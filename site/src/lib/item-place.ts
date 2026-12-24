// Where a person on /gallery/<id>/ came from, so that back, previous and next stay inside what they were looking at.
// Runs in the browser: it imports no data.
import { parseFilters } from "../../../packages/ui/scripts/index-search.ts";
import { findCards, type GalleryRecord } from "./gallery-card.ts";

export const WHOLE_LIST = "/gallery/";

/**
 * The address of the list to go back to. `referrer` is the page before this one; `remembered` the list kept from an
 * earlier demo of the same visit.
 */
export function listFrom(referrer: string, origin: string, remembered: string | null): string {
	if (!URL.canParse(referrer)) return WHOLE_LIST;
	const from = new URL(referrer);
	if (from.origin !== origin) return WHOLE_LIST;
	if (from.pathname === WHOLE_LIST) return from.pathname + from.search;
	if (from.pathname.startsWith(WHOLE_LIST) && remembered) return remembered;
	return WHOLE_LIST;
}

/** Whether the list was searched or filtered: only then are its records needed. */
export function filtered(list: string) {
	const params = new URL(list, "https://list.invalid").searchParams;
	return !!(params.get("q") || params.get("group") || Object.keys(parseFilters(params)).length);
}

/** The ids previous and next walk: the demos of the filtered list, else every demo. */
export function walk(
	order: string[],
	records: readonly GalleryRecord[],
	list: string,
	id: string
): string[] {
	const params = new URL(list, "https://list.invalid").searchParams;
	const { visible } = findCards(records, {
		query: params.get("q") ?? "",
		filters: parseFilters(params),
		group: params.get("group") || "all",
	});
	const ids = visible.filter((r) => !r.route).map((r) => r.id);
	return ids.includes(id) ? ids : order;
}
