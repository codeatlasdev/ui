// Where a finding's element is written, for the dev overlay (split from audit-client.ts).
import type { RuleFinding } from "../rules/index.js";

type Meta = {
	loc?: { file: string; line: number; column: number };
	parent?: Stack | null;
};
type Stack = {
	type: string;
	file: string;
	line: number;
	column: number;
	componentTag?: string;
	parent?: Stack | null;
};

/**
 * Where an element is written: its `__svelte_meta` (Svelte 5 dev builds). For a `ca-*` element that is the call of
 * the component in the app's markup (the nearest one in the dev stack), not the library's own file.
 */
export function sourceOf(el: Element): RuleFinding["source"] {
	if (!("__svelte_meta" in el)) return undefined;
	// Svelte's dev runtime writes this property; its shape is private to Svelte, so it is read as `Meta`.
	const m = el.__svelte_meta as Meta | undefined;
	if (!m?.loc) return undefined;
	let at: { file: string; line: number; column: number } = m.loc;
	if (el.tagName.startsWith("CA-") || [...el.classList].some((c) => c.startsWith("ca-"))) {
		const own = m.loc.file
			.split("/")
			.pop()
			?.replace(/\.svelte$/, "");
		let first: Stack | undefined;
		let hit: Stack | undefined;
		for (let p = m.parent; p && !hit; p = p.parent) {
			if (p.type !== "component") continue;
			first ??= p;
			if (p.componentTag === own) hit = p;
		}
		const call = hit ?? first;
		if (call) at = call;
	}
	return { file: at.file, line: at.line, column: at.column + 1 };
}
