// Which cards show their reports, and what that leaves visible, in document order.
import type { OrgNode } from "./forest.js";

export function openState<T>(opts: {
	forest: () => OrgNode<T>[];
	expanded: () => string[] | undefined;
	setExpanded: (ids: string[]) => void;
}) {
	let closed = $state<string[]>([]);
	const isOpen = (n: OrgNode<T>) => opts.expanded()?.includes(n.id) ?? !closed.includes(n.id);

	type Row = { n: OrgNode<T>; parent?: OrgNode<T>; siblings: OrgNode<T>[]; depth: number };
	const walk = (
		into: Row[],
		list: OrgNode<T>[],
		deep: (n: OrgNode<T>) => boolean,
		parent?: OrgNode<T>,
		depth = 1
	) => {
		for (const n of list) {
			into.push({ n, parent, siblings: list, depth });
			if (deep(n)) walk(into, n.children, deep, n, depth + 1);
		}
		return into;
	};
	const all = $derived(walk([], opts.forest(), () => true));
	const visible = $derived(walk([], opts.forest(), isOpen));

	/** Exactly the cards with reports that pass `test` are open. */
	function openWhere(test: (row: Row) => boolean) {
		const branches = all.filter((r) => r.n.children.length);
		if (opts.expanded()) opts.setExpanded(branches.filter(test).map((r) => r.n.id));
		else closed = branches.filter((r) => !test(r)).map((r) => r.n.id);
	}

	return {
		isOpen,
		openWhere,
		get all() {
			return all;
		},
		get visible() {
			return visible;
		},
		get depth() {
			return Math.max(1, ...all.map((r) => r.depth));
		},
		set(n: OrgNode<T>, open: boolean) {
			const ids = opts.expanded();
			if (ids) opts.setExpanded(open ? [...ids, n.id] : ids.filter((id) => id !== n.id));
			else closed = open ? closed.filter((id) => id !== n.id) : [...closed, n.id];
		},
		/** Opens everything above `id`, so its card is on the page. */
		reveal(id: string) {
			const up = new Set<string>();
			for (
				let r = all.find((x) => x.n.id === id);
				r?.parent;
				r = all.find((x) => x.n.id === r!.parent!.id)
			)
				up.add(r.parent.id);
			openWhere((r) => up.has(r.n.id) || isOpen(r.n));
		},
	};
}
