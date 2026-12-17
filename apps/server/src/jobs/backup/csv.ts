// Minimal CSV for the full-copy format: every value is the exact text of the database value. A null is an empty
// unquoted field, an empty string is `""`, so the two stay distinct. Money columns are exact decimal strings.
export function encodeCsv(
  columns: readonly string[],
  rows: readonly (readonly (string | null)[])[],
): string {
  const cell = (value: string | null) => (value === null ? "" : `"${value.replaceAll('"', '""')}"`);
  return [columns.join(","), ...rows.map((row) => row.map(cell).join(","))].join("\n") + "\n";
}

export function decodeCsv(text: string): { columns: string[]; rows: (string | null)[][] } {
  const records: (string | null)[][] = [];
  let record: (string | null)[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === '"') {
      let value = "";
      i += 1;
      while (i < text.length) {
        if (text[i] === '"' && text[i + 1] === '"') {
          value += '"';
          i += 2;
        } else if (text[i] === '"') {
          i += 1;
          break;
        } else {
          value += text[i];
          i += 1;
        }
      }
      record.push(value);
    } else {
      let value = "";
      while (i < text.length && text[i] !== "," && text[i] !== "\n") {
        value += text[i];
        i += 1;
      }
      record.push(value === "" ? null : value);
    }
    if (text[i] === ",") i += 1;
    else if (text[i] === "\n") {
      records.push(record);
      record = [];
      i += 1;
    }
  }
  const [header = [], ...rows] = records;
  return { columns: header.map((name) => name ?? ""), rows };
}
