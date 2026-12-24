// The next table after a structure gesture. Nothing here changes what it is given.

import type { Edit } from "./spreadsheet-model.js";
import { parseValue } from "./spreadsheet-model.js";
import type { SpreadsheetOverflowCell } from "./spreadsheet-paste.js";
import type { SpreadsheetColumn, SpreadsheetRow } from "./spreadsheet-types.js";

export interface Table {
	columns: SpreadsheetColumn[];
	rows: SpreadsheetRow[];
}

/** A new column with an id no other column has and `header` empty. */
function column(columns: SpreadsheetColumn[]): SpreadsheetColumn {
	let n = columns.length + 1;
	while (columns.some((c) => c.id === `col-${n}`)) n++;
	return { id: `col-${n}`, header: "" };
}

export const addRow = ({ columns, rows }: Table): Table => ({ columns, rows: [...rows, {}] });

export const addColumn = ({ columns, rows }: Table): Table => ({
	columns: [...columns, column(columns)],
	rows,
});

export const removeRow = ({ columns, rows }: Table, at: number): Table => ({
	columns,
	rows: rows.toSpliced(at, 1),
});

export function removeColumn({ columns, rows }: Table, at: number): Table {
	const { id } = columns[at]!;
	return {
		columns: columns.toSpliced(at, 1),
		rows: rows.map(({ [id]: _, ...rest }) => rest),
	};
}

export function moveRow({ columns, rows }: Table, from: number, to: number): Table {
	const next = rows.toSpliced(from, 1);
	next.splice(to, 0, rows[from]!);
	return { columns, rows: next };
}

export const setRow = ({ columns, rows }: Table, at: number, values: SpreadsheetRow): Table => ({
	columns,
	rows: rows.with(at, { ...rows[at], ...values }),
});

/**
 * The table after a paste that ran past its edge: the edits it made, plus new rows and columns for
 * the rest where allowed. `left` is what still did not fit, `skipped` what its column cannot hold.
 */
export function grow(
	table: Table,
	edits: Edit[],
	overflow: SpreadsheetOverflowCell[],
	allow: { rows: boolean; columns: boolean; locale?: string }
): Table & { left: SpreadsheetOverflowCell[]; skipped: number; grew: boolean } {
	const columns = [...table.columns];
	const rows = table.rows.map((r) => ({ ...r }));
	const left: SpreadsheetOverflowCell[] = [];
	let skipped = 0;
	for (const e of edits) rows[e.row]![columns[e.col]!.id] = e.value;
	for (const cell of overflow) {
		const fits =
			(cell.row < table.rows.length || allow.rows) &&
			(cell.column < table.columns.length || allow.columns);
		if (!fits) {
			left.push(cell);
			continue;
		}
		while (columns.length <= cell.column) columns.push(column(columns));
		while (rows.length <= cell.row) rows.push({});
		const col = columns[cell.column]!;
		const value = col.readonly
			? { ok: false as const }
			: parseValue(cell.value, col.type ?? "text", allow.locale);
		if (value.ok) rows[cell.row]![col.id] = value.value;
		else skipped++;
	}
	return { columns, rows, left, skipped, grew: overflow.length > left.length };
}
