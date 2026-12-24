// Moving a card under another one: the rules of where it may go, and the drag.
import { announce } from "../../utils/announce.js";
import type { OrgNode } from "./forest.js";

/** `null`: to the top level. */
export interface OrgMove<T> {
	item: T;
	parent: T | null;
}

export function orgMoving<T>(opts: {
	all: () => { n: OrgNode<T>; parent?: OrgNode<T> }[];
	name: (item: T) => string;
	canDrop: () => ((item: T, parent: T | null) => true | string) | undefined;
	onmove: () => ((move: OrgMove<T>) => void) | undefined;
	words: () => {
		there: string;
		below: string;
		top: string;
		moved: (name: string, under: string) => string;
	};
}) {
	const row = (id: string | null) => opts.all().find((r) => r.n.id === id);
	/** `true`, or why `id` cannot go under `to`. */
	function why(id: string, to: string | null): true | string {
		const from = row(id);
		if (!from) return opts.words().there;
		if ((from.parent?.id ?? null) === to) return opts.words().there;
		for (let at = to; at !== null; at = row(at)?.parent?.id ?? null)
			if (at === id) return opts.words().below;
		return opts.canDrop()?.(from.n.item, row(to)?.n.item ?? null) ?? true;
	}
	/** Asks the app to move; a refused one is said aloud. */
	function move(id: string, to: string | null): boolean {
		const answer = why(id, to);
		if (answer !== true) {
			announce(answer, "assertive");
			return false;
		}
		const item = row(id)!.n.item;
		const parent = row(to)?.n.item ?? null;
		opts.onmove()?.({ item, parent });
		announce(
			opts.words().moved(opts.name(item), parent === null ? opts.words().top : opts.name(parent))
		);
		return true;
	}
	return { why, move, name: (id: string) => opts.name(row(id)!.n.item) };
}
