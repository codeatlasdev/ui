// What a table row and a phone card share: tab stop, name, click, keys, intent and the selection mark.

import type { HTMLAttributes } from "svelte/elements";
import { ROW_CONTROL } from "../../primitives/selectors.js";
import { chain } from "../../utils/chain.js";

export interface RowEventProps<TData> {
	onRowClick?: (row: TData) => void;
	rowHref?: (row: TData) => string;
	onRowIntent?: (row: TData) => void;
	rowLabel?: (row: TData) => string;
	selected: (id: string) => boolean;
	rowAttributes?: (row: TData) => HTMLAttributes<HTMLElement>;
}

/** The app's attributes under the component's: what the component sets wins, classes join and both handlers run. */
function merge(app: object, own: object) {
	const out: Record<string, unknown> = { ...app };
	for (const [key, value] of Object.entries(own)) {
		if (value === undefined) continue;
		const theirs = out[key];
		if (key === "class") out[key] = [theirs, value];
		else if (key.startsWith("on") && typeof theirs === "function")
			out[key] = chain(theirs as (e: Event) => void, value as (e: Event) => void);
		else out[key] = value;
	}
	return out;
}

/** Returns the attributes of a row. `get` is read on every call, so prop changes stay reactive. */
export function rowPropsFor<TData>(get: () => RowEventProps<TData>) {
	// One intent per entry: touch fires pointerenter and then pointerdown on the same row.
	let intentRow: EventTarget | null = null;
	function intend(e: PointerEvent, row: TData) {
		if (intentRow === e.currentTarget) return;
		intentRow = e.currentTarget;
		get().onRowIntent?.(row);
	}
	function leave(e: PointerEvent) {
		if (intentRow === e.currentTarget) intentRow = null;
	}

	/** Clicks that belong to a control inside the cell are not row clicks. */
	function click(e: MouseEvent, row: TData) {
		const control = (e.target as Element | null)?.closest(ROW_CONTROL);
		if (control && e.currentTarget instanceof Element && e.currentTarget.contains(control)) return;
		get().onRowClick?.(row);
		if (!get().rowHref || !(e.currentTarget instanceof Element)) return;
		// The row's link is the navigation: a click beside it follows it, a modified one opens a tab.
		const link = e.currentTarget.querySelector<HTMLAnchorElement>("a.ca-datatable__row-link");
		if (!link?.href) return;
		if (e.metaKey || e.ctrlKey || e.shiftKey) window.open(link.href, "_blank", "noopener");
		else link.click();
	}

	/** Enter and Space on the row itself (not on a control inside it) act like a click. */
	function key(e: KeyboardEvent, row: TData) {
		if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
		e.preventDefault();
		get().onRowClick?.(row);
	}

	return (row: {
		id: string;
		original: TData;
	}): HTMLAttributes<HTMLElement> & { "data-selected"?: "" } => {
		const { onRowClick, rowHref, onRowIntent, rowLabel, selected, rowAttributes } = get();
		// With a link the row is no tab stop of its own: Enter on the link does it.
		const button = onRowClick && !rowHref;
		const own = {
			class: onRowClick || rowHref ? "ca-datatable__row--clickable" : undefined,
			"data-selected": selected(row.id) ? "" : undefined,
			tabindex: button ? 0 : undefined,
			"aria-label": button && rowLabel ? rowLabel(row.original) : undefined,
			onclick: onRowClick || rowHref ? (e) => click(e, row.original) : undefined,
			onkeydown: button ? (e) => key(e, row.original) : undefined,
			onpointerenter: onRowIntent ? (e) => intend(e, row.original) : undefined,
			onpointerdown: onRowIntent ? (e) => intend(e, row.original) : undefined,
			onpointerleave: onRowIntent ? leave : undefined,
		} satisfies HTMLAttributes<HTMLElement> & { "data-selected"?: "" };
		return rowAttributes ? merge(rowAttributes(row.original), own) : own;
	};
}
