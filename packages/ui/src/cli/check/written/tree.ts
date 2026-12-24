// The loose reading of a Svelte or ESTree tree that the checks of how a screen is written share.
import type { CatalogComponent } from "../catalog.ts";

/** A node of the Svelte or ESTree tree, read loosely. */
export interface Node {
	type: string;
	start: number;
	name?: string;
	[key: string]: any;
}

export type ComponentOf = (node: Node) => CatalogComponent | undefined;

export const children = (node: Node): Node[] => {
	const out: Node[] = [];
	const add = (c: any) => {
		if (!c || typeof c !== "object") return;
		if (c.type !== undefined) out.push(c);
		else if (c.nodes) out.push(...c.nodes);
	};
	for (const k in node) {
		const v = node[k];
		if (!v || typeof v !== "object" || k === "metadata" || k === "parent") continue;
		if (Array.isArray(v)) for (const c of v) add(c);
		else add(v);
	}
	return out;
};

/** Depth first, with the ancestors of each node; `false` from `visit` skips what is under it. */
export function walk(node: Node, visit: (n: Node, above: Node[]) => unknown, above: Node[] = []) {
	if (visit(node, above) === false) return;
	above.push(node);
	for (const c of children(node)) walk(c, visit, above);
	above.pop();
}

export const isText = (n: Node) => n.type === "Text" && !!String(n.data).trim();
