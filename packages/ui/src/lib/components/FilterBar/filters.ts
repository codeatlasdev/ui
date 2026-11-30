/** One facet of a list: a labelled single choice with an implicit "all". */
export interface FilterSpec {
	/** The key in the values record (and, with `useUrlState`, the schema key). */
	id: string;
	label: string;
	options: { value: string; label: string }[];
	/** The value that means "no filter" (the param's fallback). Default `""`. */
	defaultValue?: string;
}

/** Filter id to chosen value. A filter at its `defaultValue` is not in force. */
export type FilterValues = Record<string, string>;

/** A filter in force, in the shape `PageShell activeFilters` takes. */
export interface ActiveFilter {
	id: string;
	label: string;
	onremove: () => void;
}

const fallback = (s: FilterSpec) => s.defaultValue ?? "";

/** Every filter at its default: the "Clear all" value. Other keys of a URL (tab, period) are not in it. */
export function clearedFilters(specs: FilterSpec[]): FilterValues {
	return Object.fromEntries(specs.map((s) => [s.id, fallback(s)]));
}

/** The filters in force as removable items: `Status: Open`, one per facet not at its default. */
export function activeFilters(
	specs: FilterSpec[],
	values: FilterValues,
	onchange: (next: FilterValues) => void
): ActiveFilter[] {
	const out: ActiveFilter[] = [];
	for (const s of specs) {
		const v = values[s.id] ?? fallback(s);
		if (v === fallback(s)) continue;
		const text = s.options.find((o) => o.value === v)?.label ?? v;
		out.push({
			id: s.id,
			label: `${s.label}: ${text}`,
			onremove: () => onchange({ ...pick(specs, values), [s.id]: fallback(s) }),
		});
	}
	return out;
}

/** The values of `specs` only, each defaulted. */
export function pick(specs: FilterSpec[], values: FilterValues): FilterValues {
	return Object.fromEntries(specs.map((s) => [s.id, values[s.id] ?? fallback(s)]));
}
