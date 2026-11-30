// How a row becomes a card below `md`: which cell is the title, the subtitle, a meta, or left out.

import type { CaColumnMeta } from "./table-hook.svelte.js";

/** Metas shown on the card itself; the rest sit in its "more" disclosure. */
export const MOBILE_META_LIMIT = 3;

export interface CardCell {
	id: string;
	mobile?: CaColumnMeta["mobile"];
}

export interface CardLayout<C extends CardCell> {
	title?: C;
	subtitle?: C;
	meta: C[];
	more: C[];
}

/**
 * Splits a row's visible cells into card roles. The first `title` column is the title (the first column
 * when none says so), the first `subtitle` the subtitle; every other cell except `hidden` is a meta, in
 * column order, and the ones past `MOBILE_META_LIMIT` go to `more`.
 */
export function layoutCard<C extends CardCell>(cells: C[]): CardLayout<C> {
	const shown = cells.filter((c) => c.mobile !== "hidden");
	const title = shown.find((c) => c.mobile === "title") ?? shown[0];
	const subtitle = shown.find((c) => c.mobile === "subtitle" && c !== title);
	const rest = shown.filter((c) => c !== title && c !== subtitle);
	return {
		title,
		subtitle,
		meta: rest.slice(0, MOBILE_META_LIMIT),
		more: rest.slice(MOBILE_META_LIMIT),
	};
}

/** A column's label: its `meta.label`, else a plain-text header, else its id. */
export function columnLabel(column: {
	id: string;
	columnDef: { header?: unknown; meta?: CaColumnMeta };
}): string {
	const { header, meta } = column.columnDef;
	return meta?.label ?? (typeof header === "string" ? header : column.id);
}
