import { type Bounds, type CellType, type Edit, parseValue } from "./spreadsheet-model.js";

/** A pasted cell that fell past the last row or column. `row` and `column` are indexes into the grown table. */
export interface SpreadsheetOverflowCell {
	row: number;
	column: number;
	/** The clipboard text: a column that does not exist yet has no type to parse it with. */
	value: string;
}

/**
 * The edits a paste makes. The block starts at the selection's top-left; what falls past the grid is returned in
 * `overflow`, and a single value fills the whole selection. Read-only columns and values the column cannot hold
 * are skipped and counted.
 */
export function planPaste(
	cols: { type: CellType; readonly?: boolean }[],
	rowCount: number,
	sel: Bounds,
	matrix: string[][],
	locale?: string
): { edits: Edit[]; skipped: number; overflow: SpreadsheetOverflowCell[] } {
	const edits: Edit[] = [];
	let skipped = 0;
	const overflow: SpreadsheetOverflowCell[] = [];
	const put = (row: number, col: number, raw: string) => {
		const c = cols[col];
		if (!c || row >= rowCount) {
			overflow.push({ row, column: col, value: raw });
			return;
		}
		const v = c.readonly ? { ok: false as const } : parseValue(raw, c.type, locale);
		if (v.ok) edits.push({ row, col, value: v.value });
		else skipped++;
	};
	if (matrix.length === 1 && matrix[0].length === 1 && (sel.r1 > sel.r0 || sel.c1 > sel.c0)) {
		for (let r = sel.r0; r <= sel.r1; r++)
			for (let c = sel.c0; c <= sel.c1; c++) put(r, c, matrix[0][0]);
	} else {
		for (let r = 0; r < matrix.length; r++)
			for (let c = 0; c < matrix[r].length; c++) put(sel.r0 + r, sel.c0 + c, matrix[r][c]);
	}
	return { edits, skipped, overflow };
}

/** The edits that empty the selected cells that can be edited. */
export function planClear(cols: { type: CellType; readonly?: boolean }[], sel: Bounds): Edit[] {
	const edits: Edit[] = [];
	for (let r = sel.r0; r <= sel.r1; r++)
		for (let c = sel.c0; c <= sel.c1; c++)
			if (!cols[c]!.readonly)
				edits.push({ row: r, col: c, value: cols[c]!.type === "number" ? null : "" });
	return edits;
}

/** The selected cells as rows of clipboard text. */
export function selected(sel: Bounds, raw: (row: number, col: number) => string): string[][] {
	const span = (from: number, to: number) =>
		Array.from({ length: to - from + 1 }, (_, i) => from + i);
	return span(sel.r0, sel.r1).map((r) => span(sel.c0, sel.c1).map((c) => raw(r, c)));
}
