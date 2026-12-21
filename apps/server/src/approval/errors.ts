// Refusals of the approval commands; the routes map each code to an HTTP status.
export type ApprovalErrorCode =
  "invalid_scope" | "not_found" | "unclassified" | "confirmation_required" | "preview_stale";

export class ApprovalError extends Error {
  constructor(
    readonly code: ApprovalErrorCode,
    message: string,
  ) {
    super(message);
  }
}
