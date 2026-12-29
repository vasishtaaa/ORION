// Only match exact, named periods and line items. Unknown cells never become zero.
export type StatementCheck = {
  metric: string;
  quarter: string;
  given: string;
  source: string;
  matches: boolean;
};
const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
function numberText(s: string) {
  const value = s.trim().replace(/^₹\s*/, "");
  if (
    !/^[+-]?(?:\d{1,15}|\d{1,3}(?:,\d{3}){1,4}|\d{1,2}(?:,\d{2}){1,5},\d{3})(?:\.\d{1,6})?%?$/.test(
      value,
    )
  )
    return "";
  return value
    .replaceAll(",", "")
    .replace(/^\+/, "")
    .replace(/^(-?)0+(?=\d)/, "$1")
    .replace(/(\.\d*?)0+(?=%?$)/, "$1")
    .replace(/\.(?=%?$)/, "");
}
function fields(line: string, delimiter: string) {
  const parts = line.split(delimiter);
  const cells: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    let cell = parts[i].trim();
    if (cell.startsWith('"')) {
      while ((cell.length < 2 || !cell.endsWith('"')) && i + 1 < parts.length)
        cell += delimiter + parts[++i].trimEnd();
      if (cell.length < 2 || !cell.endsWith('"')) throw Error();
      cell = cell.slice(1, -1);
    }
    if (cell.includes('"')) throw Error();
    cells.push(cell);
  }
  return cells;
}
export function checkStatement(text: string, rows: string[][]) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (
    text.includes("\0") ||
    !rows.length ||
    lines.length < 2 ||
    lines.length > 200 ||
    lines.some((l) => l.length > 4096)
  )
    throw Error();
  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  const [header, ...input] = lines.map((l) => fields(l, delimiter));
  if (
    header.length < 2 ||
    header.length > 40 ||
    new Set(header.map(norm)).size !== header.length
  )
    throw Error();
  const columns = header.map((h) =>
    rows[0].findIndex((p) => norm(p) === norm(h)),
  );
  const metrics = new Set<string>();
  const checks: StatementCheck[] = [];
  let skipped = 0;
  for (const row of input) {
    const label = norm(row[0]);
    if (row.length !== header.length || metrics.has(label)) throw Error();
    metrics.add(label);
    const source = rows.slice(1).find((r) => norm(r[0]) === label);
    for (let i = 1; i < row.length; i++) {
      const given = numberText(row[i]),
        col = columns[i];
      const reference = numberText(source?.[col] || "");
      if (
        !source ||
        col <= 0 ||
        !given ||
        !reference ||
        reference.endsWith("%") !== given.endsWith("%")
      ) {
        skipped++;
        continue;
      }
      checks.push({
        metric: source[0],
        quarter: rows[0][col],
        given: row[i],
        source: source[col],
        matches: given === reference,
      });
    }
  }
  if (!checks.length) throw Error();
  return {
    checks: checks.sort((a, b) => Number(a.matches) - Number(b.matches)),
    skipped,
  };
}
