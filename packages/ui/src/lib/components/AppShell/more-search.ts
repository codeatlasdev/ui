// ─── NavMoreSheet's filter (#2529): accent-insensitive, over labels ─────────
import { foldText } from "../../utils/search.js";
import { isNavSection, type NavModule, type NavMoreGroup } from "./types.js";

/** From this many destinations the sheet shows its search box by itself. */
export const SEARCH_FROM = 12;

const has = (query: string, ...labels: (string | undefined)[]) =>
	labels.some((l) => l !== undefined && foldText(l).includes(query));

/** Modules whose own name, or a screen's, holds `query`. */
export function filterModules(modules: NavModule[], query: string): NavModule[] {
	const q = foldText(query.trim());
	if (!q) return modules;
	return modules.filter(
		(m) =>
			has(q, m.label, m.fullLabel) ||
			m.items.some((i) =>
				isNavSection(i) ? has(q, i.label, ...i.items.map((x) => x.label)) : has(q, i.label)
			)
	);
}

/** Groups with the rows that match; a title that matches keeps everything under it. */
export function filterGroups(groups: NavMoreGroup[], query: string): NavMoreGroup[] {
	const q = foldText(query.trim());
	if (!q) return groups;
	const rows = (list: NavMoreGroup["rows"]) => list.filter((r) => has(q, r.label, r.description));
	return groups.flatMap((g) => {
		if (has(q, g.title)) return [g];
		const sections = g.sections?.flatMap((s) => {
			const left = has(q, s.title) ? s.rows : rows(s.rows);
			return left.length ? [{ ...s, rows: left }] : [];
		});
		const own = rows(g.rows);
		return own.length || sections?.length ? [{ ...g, rows: own, sections }] : [];
	});
}
