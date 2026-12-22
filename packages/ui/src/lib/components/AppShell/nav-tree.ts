// Queries over a module's tree of items and sections, shared by the panel, the sidebar and the shell.
import {
	firstModulePath,
	isItemActive,
	isNavSection,
	type NavItem,
	type NavModule,
	type NavSection,
	trimmed,
} from "./types.js";

/** A section, or consecutive loose items as one list (so they can be reordered together). */
export type NavRun =
	| { section: NavSection; items?: undefined }
	| { section?: undefined; items: NavItem[] };

/** A module's entries as the panel and the sidebar draw them: loose items grouped between sections. */
export function navRuns(entries: readonly (NavItem | NavSection)[]): NavRun[] {
	const out: NavRun[] = [];
	for (const entry of entries) {
		if (isNavSection(entry)) out.push({ section: entry });
		else {
			const last = out[out.length - 1];
			if (last?.items) last.items.push(entry);
			else out.push({ items: [entry] });
		}
	}
	return out;
}

/** A module with one destination is a link of its own in the sidebar, not a group of one. */
export const moduleItem = (mod: NavModule): NavItem => ({
	id: mod.id,
	label: mod.fullLabel ?? mod.label,
	icon: mod.icon,
	tone: mod.tone,
	path: firstModulePath(mod),
	badge: typeof mod.badge === "number" ? mod.badge : undefined,
	badgeLabel: mod.badgeLabel,
	badgeTone: mod.badgeTone,
});

/** How many destinations a module lists, sections counted by their items. */
export function leafCount(mod: NavModule): number {
	return mod.items.reduce((n, e) => n + (isNavSection(e) ? e.items.length : 1), 0);
}

/**
 * The nav item that is active for `pathname` among one module's entries (sections flattened), or
 * `undefined` when none matches. Like modules, the most specific match wins whatever the order: with
 * items at `/a` and `/a/b`, `/a/b/1` is `/a/b` only and `/a/c` stays on `/a`. On a tie the first wins.
 */
export function findActiveItem(
	entries: ReadonlyArray<NavItem | NavSection>,
	pathname: string
): NavItem | undefined {
	let best: NavItem | undefined;
	let bestLength = -1;
	for (const entry of entries) {
		for (const item of isNavSection(entry) ? entry.items : [entry]) {
			const length = trimmed(item.path).length;
			if (length > bestLength && isItemActive(item, pathname)) {
				best = item;
				bestLength = length;
			}
		}
	}
	return best;
}

/** Path of the nav item that is active for `pathname` (see `findActiveItem`), or `null` when none matches. */
export function findActiveItemPath(modules: NavModule[], pathname: string): string | null {
	let best: NavItem | undefined;
	for (const mod of modules) {
		const hit = findActiveItem(mod.items, pathname);
		if (hit && (!best || trimmed(hit.path).length > trimmed(best.path).length)) best = hit;
	}
	return best?.path ?? null;
}
