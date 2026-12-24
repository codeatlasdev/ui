/** Appends in place: a copy per edge of one hub is quadratic. */
export const addNeighbor = (map: Map<string, string[]>, from: string, to: string) =>
	map.get(from)?.push(to) ?? map.set(from, [to]);

/**
 * A depth-first walk from each root in turn: the finish order (reversed, a topological order) and the edges
 * that are not back edges. A loop with its own stack, so a chain of any length does not overflow.
 */
export function depthFirst(roots: readonly string[], out: ReadonlyMap<string, string[]>) {
	const state = new Map<string, 1 | 2>();
	const finished: string[] = [];
	const forward = new Map<string, string[]>();
	const stack: { id: string; next: number }[] = [];
	const enter = (id: string) => {
		state.set(id, 1);
		stack.push({ id, next: 0 });
	};
	for (const root of roots) {
		if (state.has(root)) continue;
		enter(root);
		while (stack.length) {
			const top = stack[stack.length - 1];
			const to = out.get(top.id)?.[top.next++];
			if (to === undefined) {
				state.set(top.id, 2);
				finished.push(top.id);
				stack.pop();
			} else if (state.get(to) !== 1) {
				addNeighbor(forward, top.id, to);
				if (!state.has(to)) enter(to);
			}
		}
	}
	return { finished, forward };
}
