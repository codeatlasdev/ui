// Row actions of a DataTable: one confirmation dialog and one action sheet per table.

import type { DataTableRowAction } from "./table-hook.svelte.js";

export function createRowActions<TData>(actionsOf: (row: TData) => DataTableRowAction[]) {
	let confirming = $state<DataTableRowAction | null>(null);
	let confirmOpen = $state(false);
	let sheet = $state<{ id: string; actions: DataTableRowAction[] } | null>(null);
	let sheetOpen = $state(false);
	return {
		run(action: DataTableRowAction) {
			if (!action.confirm) {
				void action.onSelect();
				return;
			}
			confirming = action;
			confirmOpen = true;
		},
		/** The sheet a long press on a card opens: the same actions, as full-width buttons. */
		openSheet(row: { id: string; original: TData }) {
			const actions = actionsOf(row.original);
			if (!actions.length || sheetOpen) return;
			sheet = { id: row.id, actions };
			sheetOpen = true;
		},
		get confirming() {
			return confirming;
		},
		get confirmOpen() {
			return confirmOpen;
		},
		set confirmOpen(open) {
			confirmOpen = open;
		},
		get sheet() {
			return sheet;
		},
		get sheetOpen() {
			return sheetOpen;
		},
		set sheetOpen(open) {
			sheetOpen = open;
		},
	};
}
