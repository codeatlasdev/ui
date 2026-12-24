export interface OrgNode<T> {
	id: string;
	item: T;
	children: OrgNode<T>[];
}

/**
 * The roots of a flat list. Total over the input: an unknown or missing parent makes a root, a repeated id keeps
 * its first row, and a cycle is cut at the first of its members in the list, so every row appears exactly once.
 */
export function orgForest<T>(
	rows: readonly T[],
	getId: (row: T) => string,
	parentId: (row: T) => string | null | undefined
): OrgNode<T>[] {
	const nodes = new Map<string, OrgNode<T>>();
	for (const item of rows) {
		const id = getId(item);
		if (!nodes.has(id)) nodes.set(id, { id, item, children: [] });
	}
	const up = new Map<string, string>();
	// A node whose chain of parents reaches itself is cut loose before the chain is linked.
	for (const node of nodes.values()) {
		const parent = parentId(node.item);
		if (parent === null || parent === undefined || !nodes.has(parent)) continue;
		let at: string | undefined = parent;
		while (at !== undefined && at !== node.id) at = up.get(at);
		if (at === undefined) up.set(node.id, parent);
	}
	const roots: OrgNode<T>[] = [];
	for (const node of nodes.values()) {
		const parent = up.get(node.id);
		if (parent === undefined) roots.push(node);
		else nodes.get(parent)!.children.push(node);
	}
	return roots;
}
