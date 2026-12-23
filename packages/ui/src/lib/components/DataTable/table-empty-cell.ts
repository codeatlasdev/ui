import { renderComponent } from "@tanstack/svelte-table";
import DataTableEmptyCell from "./DataTableEmptyCell.svelte";

/** The cell of a column without its own: the value as text, or `text` when there is none. */
export function valueCell(empty: () => { text: string; label: string }) {
	return (context: { getValue(): unknown }) => {
		const value = context.getValue();
		if (value !== null && value !== undefined && value !== "") return String(value);
		const { text, label } = empty();
		return text ? renderComponent(DataTableEmptyCell, { text, label }) : null;
	};
}
