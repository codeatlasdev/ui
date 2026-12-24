// What /gallery/ shows, and the search over it. This module runs in the browser, so it imports no data: the catalog
// behind `gallery-items.ts` is 700 KB, and one value import from there put it in the page (#2769).
import type { IndexEntry } from "../../../packages/ui/scripts/index-build.ts";
import {
	type FilterFacet,
	type Filters,
	type SearchEntry,
	searchIndex,
} from "../../../packages/ui/scripts/index-search.ts";
import type { GalleryItem } from "./gallery-items.ts";

/** A card. `route` is there for a full page (`/templates/...`), `path` for a demo. */
export type GalleryCard = Pick<
	GalleryItem,
	"id" | "group" | "page" | "title" | "summary" | "path" | "route" | "docs" | "beta"
>;

/** A card with what the search reads: the facets of a demo, and the words of both. */
export type GalleryRecord = GalleryCard & SearchEntry;

/** What the page is built with: the first cards, and the numbers of all of them. */
export interface GalleryStart {
	cards: GalleryCard[];
	total: number;
	pages: number;
	groups: Record<string, number>;
	counts: Record<FilterFacet, Record<string, number>>;
}

/** Every record, as one file the page fetches the first time it needs more than its first cards. */
export const GALLERY_DATA = "/gallery/cards.json";

/** Cards added at a time, and how many come by scrolling alone before the page asks. */
export const PAGE = 24;
export const AUTO = PAGE * 4;

/** The `/gallery/<id>/` href of an item. */
export const viewerHref = (id: string) => `/gallery/${id}/`;

export function toCard(item: GalleryItem): GalleryCard {
	const { id, group, page, title, summary, path, route, docs, beta } = item;
	return { id, group, page, title, summary, path, route, docs, beta };
}

export function toRecord(item: GalleryItem, entry?: IndexEntry): GalleryRecord {
	const words = { use: "", tags: item.tags, components: item.components };
	if (!entry) return { ...words, ...toCard(item) };
	const { a11y, added, names, path, related, review, ...facets } = entry;
	return { ...facets, ...toCard(item) };
}

export interface GalleryQuery {
	query: string;
	filters: Filters;
	/** A group slug, or `all`. */
	group: string;
}

/** The cards that pass the words, the facets and the group, and how many each group would show. */
export function findCards(
	records: readonly GalleryRecord[],
	{ query, filters, group }: GalleryQuery,
	haystacks?: ReadonlyMap<string, string>
) {
	const matching = searchIndex(records, { query, filters, haystacks });
	const groups: Record<string, number> = {};
	for (const r of matching) groups[r.group] = (groups[r.group] ?? 0) + 1;
	const visible = group === "all" ? matching : matching.filter((r) => r.group === group);
	return { visible, groups, matching: matching.length };
}
