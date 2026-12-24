export interface CaColumnMeta {
	/** Human-readable label shown in the column-visibility toggle. */
	label?: string;
	/** An explanation behind an (i) button beside a string `header`; `tipHref` adds "Learn more". */
	tip?: string;
	tipHref?: string;
	/** Class added to the column's header cell, body cells and card field. */
	class?: string;
	/** `end` puts the column's header, cells, footer and card value at the end (numbers, amounts). */
	align?: "end";
	/** Shows a resize handle on the header (pointer, touch and keyboard). Uses the column's `size`, `minSize` and `maxSize`. */
	resizable?: boolean;
	/**
	 * What the column is in the card a row becomes below `md`: `title` (the card's heading; default for the first column),
	 * `subtitle` (a line under it), `meta` (a labelled value; default for every other column) or `hidden` (left out).
	 * Metas beyond the first three move into a "more" disclosure on the card: no column is ever dropped but `hidden`.
	 */
	mobile?: "title" | "subtitle" | "meta" | "hidden";
	/** With `onCellEdit` on the table, the cell is edited in place: a button (Enter, Space or click) swaps its text for an input of this type. The column's `cell` should render plain text. Phone cards are read-only. */
	editable?: "text" | "number";
}
