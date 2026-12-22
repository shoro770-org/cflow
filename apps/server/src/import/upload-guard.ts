import type { FastifyReply, FastifyRequest } from "fastify";
import { Limiter } from "../auth/limiter.js";

// Reading a file is the heaviest work of the server (memory and processor), and all users share one instance. So
// one file is read at a time, a few wait in line, and each user has a number of uploads per 10 minutes (ADR 0022).

export interface UploadLimits {
  /** Uploads of provider files per user in the window: import, compatibility check, template sample. */
  files: number;
  /** Uploads of the legacy sheet per user in the window: its wizard sends the same files again at each step. */
  sheets: number;
  windowMs: number;
  /** Files waiting while one is read; one more is refused at once. */
  maxWaiting: number;
  maxWaitMs: number;
}

export const UPLOAD_LIMITS: UploadLimits = {
  files: 10,
  sheets: 30,
  windowMs: 10 * 60_000,
  maxWaiting: 5,
  maxWaitMs: 20_000,
};

/** Seconds after which a refused upload is worth trying again. */
export const BUSY_RETRY_SECONDS = 10;

/** The server is reading other files: nothing was read or kept. */
export class UploadBusyError extends Error {
  constructor() {
    super("busy");
    this.name = "UploadBusyError";
  }
}

export type Fail = (
  reply: FastifyReply,
  status: number,
  code: string,
  requestId: string,
) => FastifyReply;

export class UploadGuard {
  private readonly limits: UploadLimits;
  private readonly limiter = new Limiter();
  private readonly users = new Set<string>();
  private readonly waiting: (() => void)[] = [];
  private reading = false;

  constructor(
    private readonly now: () => Date,
    private readonly fail: Fail,
    limits: Partial<UploadLimits> = {},
  ) {
    this.limits = { ...UPLOAD_LIMITS, ...limits };
  }

  /** Route hook: counts the upload before its body is read, so a refused one costs nothing. */
  limit(kind: "files" | "sheets") {
    return async (request: FastifyRequest, reply: FastifyReply): Promise<unknown> => {
      if (request.session === null) return undefined;
      const wait = this.limiter.hit(
        `${kind}:${request.session.userId}`,
        { max: this.limits[kind], windowMs: this.limits.windowMs },
        this.now().getTime(),
      );
      if (wait === 0) return undefined;
      reply.header("retry-after", String(wait));
      return this.fail(reply, 429, "too_many_uploads", request.id);
    };
  }

  /** Runs the reading of one user's file when its turn comes. One user holds one place, so no user fills the line. */
  async read<T>(userId: string, work: () => Promise<T>): Promise<T> {
    if (this.users.has(userId)) throw new UploadBusyError();
    this.users.add(userId);
    try {
      await this.turn();
      try {
        return await work();
      } finally {
        const next = this.waiting.shift();
        if (next === undefined) this.reading = false;
        else next();
      }
    } finally {
      this.users.delete(userId);
    }
  }

  private turn(): Promise<void> {
    if (!this.reading) {
      this.reading = true;
      return Promise.resolve();
    }
    if (this.waiting.length >= this.limits.maxWaiting) return Promise.reject(new UploadBusyError());
    return new Promise((resolve, reject) => {
      const start = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        this.waiting.splice(this.waiting.indexOf(start), 1);
        reject(new UploadBusyError());
      }, this.limits.maxWaitMs);
      this.waiting.push(start);
    });
  }
}
