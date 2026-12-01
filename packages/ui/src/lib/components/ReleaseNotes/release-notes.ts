// ─── ReleaseTimeline / WhatsNewModal model: grouping, search and the seen version (no Svelte) ───

import { storageGet, storageSet } from "../../utils/local-storage.js";
import { foldText } from "../../utils/search.js";

export interface ReleaseChange {
	/** Shown as a labelled chip before the text. */
	type?: "new" | "improved" | "fixed" | "removed";
	text: string;
}

/** One release of the product. */
export interface ReleaseNote {
	/** Shown as is (`4.7.0`, `2026.11`). It is also what "seen" remembers. */
	version: string;
	/** `"2026-11-30"` (or an ISO instant, read by its UTC day) or a `Date`. */
	date: string | Date;
	title?: string;
	/** Plain text under the title. */
	body?: string;
	changes?: ReleaseChange[];
}

/** `"YYYY-MM-DD"` of a release date: a string keeps its own day, a `Date` is read in UTC. */
export const dayOf = (date: string | Date): string =>
	typeof date === "string" ? date.slice(0, 10) : date.toISOString().slice(0, 10);

/** The releases of each day, the newest day first; inside a day the order given is kept. */
export function groupByDate(
	releases: readonly ReleaseNote[]
): { date: string; releases: ReleaseNote[] }[] {
	const byDay = new Map<string, ReleaseNote[]>();
	for (const r of releases) {
		const day = dayOf(r.date);
		byDay.set(day, [...(byDay.get(day) ?? []), r]);
	}
	return [...byDay]
		.sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
		.map(([date, list]) => ({ date, releases: list }));
}

const haystack = (r: ReleaseNote) =>
	foldText(
		[r.version, r.title, r.body, ...(r.changes ?? []).map((c) => c.text)].filter(Boolean).join(" ")
	);

/** The releases whose version, title, body or changes hold every word of `query` (no case, no accents). */
export function filterReleases(releases: readonly ReleaseNote[], query: string): ReleaseNote[] {
	const words = foldText(query).split(/\s+/).filter(Boolean);
	if (!words.length) return [...releases];
	return releases.filter((r) => {
		const text = haystack(r);
		return words.every((w) => text.includes(w));
	});
}

/**
 * The releases newer than `seen` (the version the person last closed), newest first, at most `max`. A
 * first visit (`seen` unset) and a seen version that is no longer listed both count everything as unseen.
 */
export function unseenReleases(
	releases: readonly ReleaseNote[],
	seen: string | undefined,
	max: number
): ReleaseNote[] {
	// A stable sort by day, newest first, so the order the app passes does not matter.
	const sorted = groupByDate(releases).flatMap((g) => g.releases);
	const at = seen === undefined ? -1 : sorted.findIndex((r) => r.version === seen);
	return (at < 0 ? sorted : sorted.slice(0, at)).slice(0, max);
}

export const readSeen = (key: string): string | undefined =>
	storageGet<string | undefined>(key, undefined);
export const markSeen = (key: string, version: string): void => storageSet(key, version);
