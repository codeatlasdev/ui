// Strings of the DataTable features that only some tables use (row reorder, column resize). They
// live here, not in the shared i18n catalog, because every component bundles that catalog.

export interface TableMessages {
	reorder: string;
	move: (row: string) => string;
	resize: (column: string) => string;
	/** Name of the button that starts editing a cell. */
	editCell: (column: string, value: string) => string;
	numberRequired: string;
	saveFailed: string;
	/** SpreadsheetGrid: the row-number column's header, the name of a cell's input, and what a paste or a clear announces. */
	rowHeader: string;
	cellInput: (column: string, row: number) => string;
	pasted: (cells: number, skipped: number, outside?: number) => string;
	cleared: (cells: number) => string;
	addRow: string;
	addColumn: string;
	removeRow: (row: number) => string;
	removeColumn: (column: string) => string;
	rowUp: (row: number) => string;
	rowDown: (row: number) => string;
	mark: (marker: string, row: number) => string;
	headerInput: (column: number) => string;
	shape: (rows: number, columns: number) => string;
	/** What a screen reader says for the dash of an empty cell. */
	noValue: string;
}

const en: TableMessages = {
	noValue: "No value",
	reorder: "Reorder",
	move: (row) => `Move ${row}`,
	resize: (column) => `Resize ${column}`,
	editCell: (column, value) => `Edit ${column}: ${value}`,
	numberRequired: "Enter a number",
	saveFailed: "Could not save",
	rowHeader: "Row",
	cellInput: (column, row) => `${column}, row ${row}`,
	pasted: (cells, skipped, outside) =>
		`${cells} ${cells === 1 ? "cell" : "cells"} pasted${skipped ? `, ${skipped} skipped` : ""}${outside ? `, ${outside} did not fit` : ""}`,
	cleared: (cells) => `${cells} ${cells === 1 ? "cell" : "cells"} cleared`,
	addRow: "Add row",
	addColumn: "Add column",
	removeRow: (row) => `Remove row ${row}`,
	removeColumn: (column) => `Remove column ${column}`,
	rowUp: (row) => `Move row ${row} up`,
	rowDown: (row) => `Move row ${row} down`,
	mark: (marker, row) => `${marker}, row ${row}`,
	headerInput: (column) => `Name of column ${column}`,
	shape: (rows, columns) => `${rows} rows, ${columns} columns`,
};

const ptBR: TableMessages = {
	noValue: "Sem valor",
	reorder: "Reordenar",
	move: (row) => `Mover ${row}`,
	resize: (column) => `Redimensionar ${column}`,
	editCell: (column, value) => `Editar ${column}: ${value}`,
	numberRequired: "Informe um número",
	saveFailed: "Não foi possível salvar",
	rowHeader: "Linha",
	cellInput: (column, row) => `${column}, linha ${row}`,
	pasted: (cells, skipped, outside) =>
		`${cells} ${cells === 1 ? "célula colada" : "células coladas"}${skipped ? `, ${skipped} ignoradas` : ""}${outside ? `, ${outside} fora da grade` : ""}`,
	cleared: (cells) => `${cells} ${cells === 1 ? "célula limpa" : "células limpas"}`,
	addRow: "Adicionar linha",
	addColumn: "Adicionar coluna",
	removeRow: (row) => `Remover linha ${row}`,
	removeColumn: (column) => `Remover coluna ${column}`,
	rowUp: (row) => `Mover linha ${row} para cima`,
	rowDown: (row) => `Mover linha ${row} para baixo`,
	mark: (marker, row) => `${marker}, linha ${row}`,
	headerInput: (column) => `Nome da coluna ${column}`,
	shape: (rows, columns) => `${rows} linhas, ${columns} colunas`,
};

/** Strings for a BCP 47 tag (`pt-BR`, `pt`, `en-GB`); English when the language is unknown. */
export function tableMessages(locale: string): TableMessages {
	return locale.toLowerCase().startsWith("pt") ? ptBR : en;
}
