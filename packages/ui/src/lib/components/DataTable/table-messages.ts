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
}

const en: TableMessages = {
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
};

const ptBR: TableMessages = {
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
};

/** Strings for a BCP 47 tag (`pt-BR`, `pt`, `en-GB`); English when the language is unknown. */
export function tableMessages(locale: string): TableMessages {
	return locale.toLowerCase().startsWith("pt") ? ptBR : en;
}
