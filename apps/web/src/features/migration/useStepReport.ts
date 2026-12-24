import { useEffect, useRef } from "react";
import type { MigrationApi, SheetField } from "./api.js";

const STEPS = ["intro", "rules", "transactions", "reconciliation", "compat"] as const;

/**
 * Tells the server's log where the person is in the wizard and which file fields are filled, so that whoever helps
 * them sees a step that was skipped or a file that is missing. Never a file name or anything from a file.
 */
export function useStepReport(
  client: MigrationApi,
  step: number,
  chosen: Record<SheetField, File | null>,
  rulesDone: boolean,
): void {
  const files = (Object.keys(chosen) as SheetField[]).filter((name) => chosen[name] !== null);
  const key = files.join();
  const before = useRef<{ step: number; key: string } | null>(null);
  useEffect(() => {
    const last = before.current;
    if (last?.step === step && last.key === key) return;
    before.current = { step, key };
    const move =
      last === null
        ? "open"
        : step < last.step
          ? "back"
          : step === last.step
            ? "files"
            : STEPS[step] === "transactions" && !rulesDone
              ? "skip"
              : "next";
    client.reportStep?.({ step: STEPS[step] ?? "intro", move, files });
  });
}
