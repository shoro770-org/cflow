// Client of the template editor endpoints (M6-02). Nothing is stored by these calls: validation and the sample
// test run in server memory. Amounts travel as decimal strings of agorot (ADR 0015).
import { retryOf, type Retry } from "../format/retry.js";

export type TemplateData = Record<string, unknown> & {
  provider: string;
  kind: "bank" | "card";
  header: { line?: number; marker?: string };
  dateFormat: string;
  columns: Record<string, string>;
};

export interface TemplateListItem {
  provider: string;
  kind: string;
  status: string;
}
export interface SampleRow {
  line: number;
  date: string;
  description: string;
  direction: string;
  amountMinor: string;
  account: string | null;
  warnings: string[];
}
export interface SampleResult {
  rows: SampleRow[];
  rowCount: number;
  errors: { line: number; code: string }[];
}

export class TemplateApiError extends Error {
  constructor(
    readonly code: string,
    readonly paths: string[] = [],
    /** When the server takes the file again. */
    readonly retry?: Retry,
  ) {
    super(code);
  }
}

export interface TemplatesApi {
  list(): Promise<TemplateListItem[]>;
  get(provider: string): Promise<TemplateData>;
  validate(template: TemplateData): Promise<void>;
  test(template: TemplateData, ext: string, sampleBase64: string): Promise<SampleResult>;
}

async function csrf(): Promise<string> {
  const response = await fetch("/api/session", { credentials: "same-origin" });
  if (!response.ok) throw new TemplateApiError("unauthenticated");
  return ((await response.json()) as { csrfToken: string }).csrfToken;
}

async function failure(response: Response): Promise<TemplateApiError> {
  try {
    const body = (await response.json()) as { error?: { code?: string; paths?: string[] } };
    return new TemplateApiError(
      body.error?.code ?? "failed",
      body.error?.paths ?? [],
      retryOf(response),
    );
  } catch {
    return new TemplateApiError("failed");
  }
}

async function post<T>(url: string, body: object): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}

export const httpTemplatesApi: TemplatesApi = {
  async list() {
    const response = await fetch("/api/templates", { credentials: "same-origin" });
    if (!response.ok) throw await failure(response);
    return ((await response.json()) as { templates: TemplateListItem[] }).templates;
  },
  async get(provider) {
    const response = await fetch(`/api/templates/${encodeURIComponent(provider)}`, {
      credentials: "same-origin",
    });
    if (!response.ok) throw await failure(response);
    return ((await response.json()) as { template: TemplateData }).template;
  },
  async validate(template) {
    await post("/api/templates/validate", { template });
  },
  test: (template, ext, sample) => post("/api/templates/test", { template, ext, sample }),
};
