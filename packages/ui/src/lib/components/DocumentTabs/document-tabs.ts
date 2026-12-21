// Rules of a document tab strip that need no DOM: which tabs close, where a moved tab may land, which
// tab takes over when one closes. `DocumentTabs` calls these; they are tested on their own.

import type { DndDropEvent } from "../../primitives/dnd.js";
import type { IconComponent } from "../../types.js";

export interface DocumentTab {
	id: string;
	/** Visible name, and the start of the accessible one. */
	label: string;
	/** Hover text (a full path). */
	title?: string;
	icon?: IconComponent;
	/** Pinned tabs come first in `tabs`, have no close button and stay among the pinned ones when moved. */
	pinned?: boolean;
	/** `dirty`: unsaved changes (a dot); `busy`: work in progress (a spinner). Both join the tab's name. */
	status?: "dirty" | "busy";
	/** `false`: no close button, and Delete and the middle click do nothing. Default true; pinned tabs never close. */
	closable?: boolean;
}

/** A tab moved inside its own strip: `from` and `to` are its index before and after. */
export interface DocumentTabsReorder {
	id: string;
	from: number;
	to: number;
}

/** A tab dropped on this strip from another strip of the same `group`. */
export interface DocumentTabsMove {
	id: string;
	from: { strip: string; index: number };
	to: { strip: string; index: number };
}

export const canClose = (tab: DocumentTab): boolean => !tab.pinned && tab.closable !== false;

/**
 * The index a tab may land on: a pinned tab among the pinned ones at the start, any other tab after
 * them. `incoming` is a tab from another strip (one more slot, and it lands among the unpinned).
 */
export function clampIndex(
	tabs: readonly DocumentTab[],
	to: number,
	pinned: boolean,
	incoming = false
): number {
	const pinnedCount = tabs.filter((t) => t.pinned).length;
	const last = incoming ? tabs.length : tabs.length - 1;
	const lo = pinned && !incoming ? 0 : pinnedCount;
	const hi = pinned && !incoming ? pinnedCount - 1 : last;
	return Math.max(lo, Math.min(hi, to));
}

/** What a key on a focused tab asks for. Plain arrows, Home and End move focus (roving tabindex). */
export function stripKey(
	e: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey">,
	rtl: boolean
): "close" | "rename" | "forward" | "back" | null {
	if ((e.key === "Delete" || e.key === "Backspace") && !(e.altKey || e.ctrlKey || e.metaKey))
		return "close";
	if (e.key === "F2") return "rename";
	if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return null;
	return (e.key === "ArrowRight") !== rtl ? "forward" : "back";
}

/**
 * A drop on strip `strip` as the strip's own event: a reorder (from this strip, clamped to its pinned
 * or unpinned run; `null` when it lands where it was) or a move (from another strip).
 */
export function dropResult(
	tabs: readonly DocumentTab[],
	strip: string,
	e: DndDropEvent
): { reorder: DocumentTabsReorder } | { move: DocumentTabsMove } | null {
	if (e.from.container !== strip) {
		const to = { strip, index: clampIndex(tabs, e.to.index, false, true) };
		return { move: { id: e.id, from: { strip: e.from.container, index: e.from.index }, to } };
	}
	const to = clampIndex(tabs, e.to.index, !!tabs[e.from.index]?.pinned);
	return to === e.from.index ? null : { reorder: { id: e.id, from: e.from.index, to } };
}

/** The tab that takes focus (and the selection, when it held it) after `id` closes: the next one, else the previous. */
export function neighbour(tabs: readonly DocumentTab[], id: string): string | undefined {
	const i = tabs.findIndex((t) => t.id === id);
	if (i < 0) return undefined;
	return (tabs[i + 1] ?? tabs[i - 1])?.id;
}
