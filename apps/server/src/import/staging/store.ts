import { randomBytes } from "node:crypto";
import type { ParseResult } from "../types.js";

/** Time to live of a staged preview (ADR 0006, FR-IMP-11). */
export const STAGING_TTL_MS = 15 * 60 * 1000;

/** Previews one user holds at once, for a few open tabs: about 12 MB each with the most rows a file may have. */
export const MAX_PREVIEWS_PER_USER = 3;

/** What one preview keeps in memory: the parsed rows and the choices of the upload. Never the bytes or the file name. */
export interface StagedImport {
  readonly provider: string;
  readonly accountKey: string;
  readonly parsed: ParseResult;
}

interface Entry {
  readonly userId: string;
  readonly sessionId: string;
  readonly expiresAt: number;
  readonly staged: StagedImport;
}

/**
 * In-memory staging area (ADR 0006, ADR 0017 stage 5): a Map keyed by a random token bound to the user.
 * Nothing here is ever written to disk, the database, a backup or a log. An entry is gone after confirm
 * (`take`), cancel, expiry, logout and process restart.
 */
export class StagingStore {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly now: () => Date,
    private readonly ttlMs: number = STAGING_TTL_MS,
  ) {}

  /** Stages a parsed import for a user and returns its token and expiry time; the user's oldest gives way. */
  put(
    owner: { userId: string; sessionId: string },
    staged: StagedImport,
  ): { token: string; expiresAt: Date } {
    this.purgeExpired();
    // A Map keeps the order of insertion, so the first ones are the oldest.
    const own = [...this.entries].filter(([, entry]) => entry.userId === owner.userId);
    for (const [old] of own.slice(0, -(MAX_PREVIEWS_PER_USER - 1))) this.entries.delete(old);
    const token = randomBytes(32).toString("base64url");
    const expiresAt = this.now().getTime() + this.ttlMs;
    this.entries.set(token, { ...owner, expiresAt, staged });
    return { token, expiresAt: new Date(expiresAt) };
  }

  /** The staged import of this user, or undefined when unknown, expired or owned by someone else. */
  get(token: string, userId: string): StagedImport | undefined {
    return this.live(token, userId)?.staged;
  }

  /** Returns and removes the entry (the confirm step), or undefined when it is not available. */
  take(token: string, userId: string): StagedImport | undefined {
    const entry = this.live(token, userId);
    if (entry !== undefined) this.entries.delete(token);
    return entry?.staged;
  }

  /** Cancel: removes the entry when it belongs to the user. */
  cancel(token: string, userId: string): boolean {
    const entry = this.entries.get(token);
    if (entry === undefined || entry.userId !== userId) return false;
    this.entries.delete(token);
    return true;
  }

  /** Logout: drops everything staged in that session. */
  purgeSession(sessionId: string): void {
    for (const [token, entry] of this.entries) {
      if (entry.sessionId === sessionId) this.entries.delete(token);
    }
  }

  /** Drops every expired entry; run by a timer and before each new upload. */
  purgeExpired(): void {
    const at = this.now().getTime();
    for (const [token, entry] of this.entries) {
      if (entry.expiresAt <= at) this.entries.delete(token);
    }
  }

  /** The number of entries held (a count only). */
  get size(): number {
    return this.entries.size;
  }

  private live(token: string, userId: string): Entry | undefined {
    const entry = this.entries.get(token);
    if (entry === undefined) return undefined;
    if (entry.expiresAt <= this.now().getTime()) {
      this.entries.delete(token);
      return undefined;
    }
    return entry.userId === userId ? entry : undefined;
  }
}
