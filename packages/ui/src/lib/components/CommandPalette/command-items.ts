import { isNavSection, type NavItem, type NavModule } from "../AppShell/types.js";

/** A screen of `modules`, as the palette lists it. */
export type FlatItem = NavItem & { moduleLabel: string };

export function flatItems(modules: NavModule[]): FlatItem[] {
	return modules.flatMap((mod) =>
		mod.items
			.flatMap((entry) => (isNavSection(entry) ? entry.items : [entry]))
			.map((item) => ({ ...item, moduleLabel: mod.label }))
	);
}

/** The screens matching `term` (lower case), label matches first so Enter opens what was typed. */
export function matchItems(items: FlatItem[], term: string): FlatItem[] {
	const has = (word?: string) => !!word?.toLowerCase().includes(term);
	return items
		.filter((i) => [i.label, i.moduleLabel, i.description, ...(i.keywords ?? [])].some(has))
		.sort((a, b) => Number(has(b.label)) - Number(has(a.label)));
}
