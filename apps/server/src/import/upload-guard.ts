import type { FastifyReply, FastifyRequest } from "fastify";
import { Limiter } from "../auth/limiter.js";

// Reading a file is the heaviest work of the server (memory and processor), and all users share one instance. So
// one file is read at a time, a few wait in line, and each user has a number of uploads per 10 minutes (ADR 0022).
// A route that takes a file says so in its configuration (`upload`), and the hooks below do the rest.

/** What a route takes: provider files, or the legacy sheet with its lists. */
export type UploadKind = "files" | "sheets";

declare module "fastify" {
  interface FastifyContextConfig {
    upload?: UploadKind;
  }
}

export interface LineLimits {
  /** Uploads held besides the one that is read; one more is refused before its file is received. */
  maxWaiting: number;
  /** Longer than the longest reading (`parseTimeoutMs`), so one slow file never turns away the next in line. */
  maxWaitMs: number;
  /** For the file to arrive; a connection that stalls loses its place. */
  maxReceiveMs: number;
}

export interface UploadLimits extends LineLimits {
  /** Uploads of provider files per user in the window: import, compatibility check, template sample. */
  files: number;
  /** Uploads of the legacy sheet per user in the window: its wizard sends the same files again at each step. */
  sheets: number;
  windowMs: number;
}

export const UPLOAD_LIMITS: UploadLimits = {
  files: 30,
  sheets: 30,
  windowMs: 10 * 60_000,
  maxWaiting: 5,
  maxWaitMs: 45_000,
  maxReceiveMs: 120_000,
};

/** Seconds after which a refused upload is worth trying again. */
export const BUSY_RETRY_SECONDS = 10;

/** Refused, and nothing was read or kept: other files are being read, or an earlier one of the same user. */
export class UploadBusyError extends Error {
  constructor(readonly code: "busy" | "previous_upload" = "busy") {
    super(code);
    this.name = "UploadBusyError";
  }
}

/** One upload, from before its file is received until its answer is sent. */
interface Place {
  readonly userId: string;
  /** Aborted when nobody waits for the answer any more. */
  readonly gone: AbortController;
}

/** The places of the uploads in the server's memory, and the turn to read. One user holds one place. */
export class ReadingLine {
  private readonly places = new Map<string, Place>();
  private readonly waiting: (() => void)[] = [];
  private reading = false;

  constructor(private readonly limits: LineLimits) {}

  enter(userId: string): Place {
    if (this.places.has(userId)) throw new UploadBusyError("previous_upload");
    if (this.places.size > this.limits.maxWaiting) throw new UploadBusyError();
    const place = { userId, gone: new AbortController() };
    this.places.set(userId, place);
    return place;
  }

  leave(place: Place): void {
    if (this.places.get(place.userId) === place) this.places.delete(place.userId);
  }

  /** The sender is gone: the place is free, and a file that waits or is read is dropped. */
  drop(place: Place): void {
    this.leave(place);
    place.gone.abort();
  }

  /** Runs the reading of a place's file when its turn comes. */
  async read<T>(place: Place, work: (gone: AbortSignal) => Promise<T>): Promise<T> {
    await this.turn(place.gone.signal);
    try {
      return await work(place.gone.signal);
    } finally {
      const next = this.waiting.shift();
      if (next === undefined) this.reading = false;
      else next();
    }
  }

  private turn(gone: AbortSignal): Promise<void> {
    if (gone.aborted) return Promise.reject(new UploadBusyError());
    if (!this.reading) {
      this.reading = true;
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const stop = () => {
        clearTimeout(timer);
        gone.removeEventListener("abort", giveUp);
      };
      const start = () => {
        stop();
        resolve();
      };
      const giveUp = () => {
        stop();
        this.waiting.splice(this.waiting.indexOf(start), 1);
        reject(new UploadBusyError());
      };
      const timer = setTimeout(giveUp, this.limits.maxWaitMs);
      gone.addEventListener("abort", giveUp);
      this.waiting.push(start);
    });
  }
}

export type Fail = (
  reply: FastifyReply,
  status: number,
  code: string,
  requestId: string,
) => FastifyReply;

export class UploadGuard {
  readonly line: ReadingLine;
  private readonly limits: UploadLimits;
  private readonly limiter = new Limiter();
  private readonly held = new WeakMap<FastifyRequest, { place: Place; arrival: NodeJS.Timeout }>();

  constructor(
    private readonly now: () => Date,
    private readonly fail: Fail,
    limits: Partial<UploadLimits> = {},
  ) {
    this.limits = { ...UPLOAD_LIMITS, ...limits };
    this.line = new ReadingLine(this.limits);
  }

  /**
   * onRequest hook, after the session check: takes the user's place and counts the upload before its body is
   * received, so a refused one costs nothing, and a refused one is not counted.
   */
  readonly enter = async (request: FastifyRequest, reply: FastifyReply): Promise<unknown> => {
    const kind = request.routeOptions.config.upload;
    if (kind === undefined || request.session === null) return undefined;
    const { userId } = request.session;
    const place = this.line.enter(userId);
    const wait = this.limiter.hit(
      `${kind}:${userId}`,
      { max: this.limits[kind], windowMs: this.limits.windowMs },
      this.now().getTime(),
    );
    if (wait > 0) {
      this.line.leave(place);
      reply.header("retry-after", String(wait));
      return this.fail(reply, 429, "too_many_uploads", request.id);
    }
    const arrival = setTimeout(() => {
      this.line.drop(place);
      request.raw.destroy();
    }, this.limits.maxReceiveMs);
    arrival.unref();
    this.held.set(request, { place, arrival });
    // After a normal answer the place is already free and this changes nothing.
    reply.raw.once("close", () => {
      clearTimeout(arrival);
      this.line.drop(place);
    });
    return undefined;
  };

  /** onSend hook: frees the place just before the answer goes out, so the next upload is not refused. */
  readonly leave = async (request: FastifyRequest): Promise<void> => {
    const held = this.held.get(request);
    if (held === undefined) return;
    clearTimeout(held.arrival);
    this.line.leave(held.place);
  };

  /** Runs the reading of this request's file when its turn comes; `gone` tells the work that the sender left. */
  async read<T>(request: FastifyRequest, work: (gone: AbortSignal) => Promise<T>): Promise<T> {
    const held = this.held.get(request);
    if (held === undefined) throw new Error("A route that reads a file has no upload kind");
    clearTimeout(held.arrival);
    return this.line.read(held.place, work);
  }
}
