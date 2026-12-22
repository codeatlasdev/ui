// What `codeatlas-ui compare` prints.
import type { DiffRow } from "./compare.ts";

/** Plain aligned text, one line per row after a header; `No differences.` when there is nothing to show. */
export function formatTable(rows: DiffRow[]): string {
	if (rows.length === 0) return "No differences.";
	const head = ["element", "viewport", "property", "A", "B", "deviation"];
	const body = rows.map((r) => [
		r.key,
		String(r.viewport),
		r.property,
		r.a,
		r.b,
		Number.isFinite(r.deviation) ? String(Math.round(r.deviation * 100) / 100) : "∞",
	]);
	const widths = head.map((h, i) => Math.max(h.length, ...body.map((row) => row[i].length)));
	const line = (cells: string[]) =>
		cells
			.map((c, i) => c.padEnd(widths[i]))
			.join("  ")
			.trimEnd();
	return [line(head), ...body.map(line)].join("\n");
}
