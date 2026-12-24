// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  httpMigrationApi,
  type MigrationApi,
  type SheetField,
} from "../src/features/migration/api.js";
import { useStepReport } from "../src/features/migration/useStepReport.js";

// The screen's side of the history migration in the log (TC-SEC-010): where the person is and which fields are
// filled, once per change, and never the name of a file.
beforeEach(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));
afterEach(() => vi.unstubAllGlobals());

const file = new File(["private"], "private-name.csv");
const none: Record<SheetField, File | null> = {
  expenseRules: null,
  incomeRules: null,
  mapping: null,
  dataSheet: null,
};

it("TC-SEC-010 FR-IMP-11#3 the wizard reports its steps and the filled fields, not the files", async () => {
  const fetched = vi.fn<typeof fetch>(async () => new Response(null));
  vi.stubGlobal("fetch", fetched);
  const client: MigrationApi = httpMigrationApi("csrf");
  function Page(props: { step: number; chosen: typeof none; done?: boolean }) {
    useStepReport(client, props.step, props.chosen, props.done ?? false);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const show = (step: number, chosen: typeof none, done = false) =>
    act(async () => root.render(<Page step={step} chosen={chosen} done={done} />));
  const rules = { ...none, expenseRules: file, mapping: file };
  await show(0, none);
  await show(1, none);
  await show(1, rules);
  await show(1, rules);
  await show(2, rules);
  await show(1, rules);
  await show(2, rules, true);
  await act(async () => root.unmount());

  const files = ["expenseRules", "mapping"];
  expect(fetched.mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as unknown)).toEqual([
    { step: "intro", move: "open", files: [] },
    { step: "rules", move: "next", files: [] },
    { step: "rules", move: "files", files },
    { step: "transactions", move: "skip", files },
    { step: "rules", move: "back", files },
    { step: "transactions", move: "next", files },
  ]);
  expect(JSON.stringify(fetched.mock.calls)).not.toContain("private");
});
