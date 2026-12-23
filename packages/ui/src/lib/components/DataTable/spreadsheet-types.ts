import type { CellType, CellValue } from "./spreadsheet-model.js";

export interface SpreadsheetColumn {
	/** Key of the value in each row. */
	id: string;
	header: string;
	/** `number` cells are right-aligned and take numbers only (a dot or a decimal comma). Default `text`. */
	type?: CellType;
	/** The column cannot be edited, cleared or pasted into. */
	readonly?: boolean;
	/** How a value shows in the cell (the clipboard and the editor keep the raw value). */
	format?: (value: CellValue) => string;
}

/** A row: values by column id. */
export type SpreadsheetRow = Record<string, CellValue | undefined>;

/** One cell that changed. `row` is the index in `rows`. */
export interface SpreadsheetChange {
	row: number;
	column: string;
	value: CellValue;
	previous: CellValue;
}

/** A change of the table's shape. `columns` and `rows` are the whole next table: assign both. */
export interface SpreadsheetStructureChange {
	kind:
		| "header"
		| "add-row"
		| "add-column"
		| "remove-row"
		| "remove-column"
		| "move-row"
		| "mark"
		| "paste";
	columns: SpreadsheetColumn[];
	rows: SpreadsheetRow[];
}

/** A flag per row (highlight, favorite): `row[key]` is 1 or null. */
export interface SpreadsheetRowMarker {
	label: string;
	key: string;
}
