import { afterEach, describe, expect, it } from "vitest";
import { currentMonth } from "../src/dashboard/period.js";

// TC-DATE-029 web part: the default period ("current month", and so the current year) follows the device's
// local time zone (ADR 0015), so the new year starts at local midnight, not at midnight UTC.
const originalTz = process.env["TZ"];
afterEach(() => {
  if (originalTz === undefined) delete process.env["TZ"];
  else process.env["TZ"] = originalTz;
});

describe("TC-DATE-029 current month at the turn of the year", () => {
  it.each([
    // zone, the UTC instants of local 2026-12-31 23:59 and local 2027-01-01 00:01
    ["Etc/GMT+8", "2027-01-01T07:59:00Z", "2027-01-01T08:01:00Z"],
    ["Asia/Jerusalem", "2026-12-31T21:59:00Z", "2026-12-31T22:01:00Z"],
    ["Pacific/Kiritimati", "2026-12-31T09:59:00Z", "2026-12-31T10:01:00Z"],
  ] as const)(
    "TC-DATE-029 FR-DASH-02 in %s the default switches at local midnight",
    (zone, before, after) => {
      process.env["TZ"] = zone;
      expect(currentMonth(new Date(before))).toEqual({
        mode: "month",
        from: "2026-12-01",
        to: "2026-12-31",
      });
      expect(currentMonth(new Date(after))).toEqual({
        mode: "month",
        from: "2027-01-01",
        to: "2027-01-31",
      });
    },
  );
});
