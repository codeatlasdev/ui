import { decimalOf, parseNumber } from "../NumberField/number-text.js";
// The pure part of SpreadsheetGrid: where a key moves the active cell, how clipboard text (TSV) becomes cell values.

export type CellValue = string | number | null;
export type CellType = "text" | "number";
export interface Pos {
	row: number;
	col: number;
}
export interface Size {
	rows: number;
	cols: number;
}
export interface Bounds {
	r0: number;
	r1: number;
	c0: number;
	c1: number;
}
export interface Edit {
	row: number;
	col: number;
	value: CellValue;
}

/** Where `key` takes the active cell: arrows by one, `ctrl` to the edge, Home/End along the row, PageUp/PageDown by `page` rows. Clamped to the grid; other keys leave it. */
export function moveActive(
	pos: Pos,
	key: string,
	size: Size,
	{ ctrl = false, page = 10 }: { ctrl?: boolean; page?: number } = {}
): Pos {
	const lastRow = size.rows - 1;
	const lastCol = size.cols - 1;
	const row = (r: number) => Math.min(lastRow, Math.max(0, r));
	const col = (c: number) => Math.min(lastCol, Math.max(0, c));
	switch (key) {
		case "ArrowUp":
			return { row: ctrl ? 0 : row(pos.row - 1), col: pos.col };
		case "ArrowDown":
			return { row: ctrl ? lastRow : row(pos.row + 1), col: pos.col };
		case "ArrowLeft":
			return { row: pos.row, col: ctrl ? 0 : col(pos.col - 1) };
		case "ArrowRight":
			return { row: pos.row, col: ctrl ? lastCol : col(pos.col + 1) };
		case "Home":
			return { row: ctrl ? 0 : pos.row, col: 0 };
		case "End":
			return { row: ctrl ? lastRow : pos.row, col: lastCol };
		case "PageUp":
			return { row: row(pos.row - page), col: pos.col };
		case "PageDown":
			return { row: row(pos.row + page), col: pos.col };
		default:
			return pos;
	}
}

/** The cell Tab (or Shift+Tab with `back`) goes to: along the row, then the next row's first cell. The same cell at either end. */
export function nextCell(pos: Pos, size: Size, back = false): Pos {
	if (back) {
		if (pos.col > 0) return { row: pos.row, col: pos.col - 1 };
		return pos.row > 0 ? { row: pos.row - 1, col: size.cols - 1 } : pos;
	}
	if (pos.col < size.cols - 1) return { row: pos.row, col: pos.col + 1 };
	return pos.row < size.rows - 1 ? { row: pos.row + 1, col: 0 } : pos;
}

/** The rectangle between two corners, whichever way they were picked. */
export function boundsOf(a: Pos, b: Pos): Bounds {
	return {
		r0: Math.min(a.row, b.row),
		r1: Math.max(a.row, b.row),
		c0: Math.min(a.col, b.col),
		c1: Math.max(a.col, b.col),
	};
}

/** Clipboard text as rows of cells: tabs between cells, newlines between rows, `"` quoting a cell that holds either (`""` is a quote). One trailing newline is dropped. */
export function parseTsv(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = "";
	let quoted = false;
	let i = 0;
	const endRow = () => {
		row.push(cell);
		rows.push(row);
		row = [];
		cell = "";
	};
	while (i < text.length) {
		const ch = text[i];
		if (quoted) {
			if (ch === '"') {
				if (text[i + 1] === '"') {
					cell += '"';
					i++;
				} else quoted = false;
			} else cell += ch;
		} else if (ch === '"' && cell === "") quoted = true;
		else if (ch === "\t") {
			row.push(cell);
			cell = "";
		} else if (ch === "\n" || ch === "\r") {
			if (ch === "\r" && text[i + 1] === "\n") i++;
			endRow();
		} else cell += ch;
		i++;
	}
	if (cell !== "" || row.length > 0) endRow();
	return rows;
}

/** Rows of cells as clipboard text, quoting a cell that holds a tab, a newline or a quote. */
export function toTsv(rows: string[][]): string {
	const q = (c: string) => (/[\t\n\r"]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c);
	return rows.map((r) => r.map(q).join("\t")).join("\n");
}

/**
 * Typed text into a cell value: text as is; a number read with the separators of `locale`, so `1.500` is 1500 in
 * `pt-BR` (#2845). Empty clears; `ok: false` when it does not fit.
 */
export function parseValue(
	raw: string,
	type: CellType,
	locale?: string
): { ok: true; value: CellValue } | { ok: false } {
	if (type === "text") return { ok: true, value: raw };
	const t = raw.trim();
	const n = /^[+-]?\d+(\.\d+)?e[+-]?\d+$/i.test(t) ? Number(t) : parseNumber(t, locale);
	return n === undefined || (n !== null && !Number.isFinite(n))
		? { ok: false }
		: { ok: true, value: n };
}

/** A cell value as the text to edit or copy: a number with the decimal mark `parseValue` reads back. */
export const writeValue = (value: CellValue | undefined, locale?: string): string =>
	typeof value === "number" ? String(value).replace(".", decimalOf(locale)) : String(value ?? "");

/** The cell of `grid` that `target` is in, from its `data-cell="row:col"`. */
export function cellAt(grid: Element | null, target: EventTarget | null): Pos | null {
	const cell = (target as Element | null)?.closest<HTMLElement>("[data-cell]");
	if (!cell || !grid?.contains(cell)) return null;
	const [row, col] = (cell.dataset.cell as string).split(":").map(Number);
	return { row: row!, col: col! };
}
