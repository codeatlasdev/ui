/** A component or a shipped style sheet in `dist/parts.json`, and its override surface. */
interface PartsOwner {
	name: string;
	/** `ca-*` classes (and `@keyframes` names); `stable: false` may change in any release. */
	parts: { name: string; stable: boolean }[];
	variables?: string[];
	data?: { name: string; values: string[] }[];
}

/** The slice of the library's `dist/parts.json` the checks read (`workarounds`, `check`, `part-override`). */
export interface PartsData {
	components: PartsOwner[];
	/** Classes a shipped style sheet adds (`.ca-prose`, `.ca-selectable`): stable like a component's (#1808). */
	stylesheets?: PartsOwner[];
}

/** The stable names, and for every other part the owner and the hooks to use instead. */
export interface PartsIndex {
	stable: string[];
	internal: Record<string, { component: string; hooks: string[] }>;
}

/** One pass over the components and the style sheets of {@link PartsData}. */
export function indexParts({ components, stylesheets = [] }: PartsData): PartsIndex {
	const stable = new Set<string>();
	const internal: PartsIndex["internal"] = {};
	for (const c of [...components, ...stylesheets]) {
		const hooks = [...(c.variables ?? []), ...(c.data ?? []).map((d) => d.name)];
		for (const p of c.parts) {
			if (p.stable) stable.add(p.name);
			else internal[p.name] ??= { component: c.name, hooks };
		}
	}
	return { stable: [...stable], internal };
}

/** Every `ca-*` name the library documents as stable, from its components and its style sheets. */
export const stablePartNames = (data: PartsData): Set<string> => new Set(indexParts(data).stable);
