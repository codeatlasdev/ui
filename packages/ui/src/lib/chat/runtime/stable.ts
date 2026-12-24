// A turn that did not change stays the same object: a streamed chunk redraws only the turn it grew.
import type { ChatTurn } from "../types.js";

function same(a: unknown, b: unknown): boolean {
	if (Object.is(a, b)) return true;
	if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
	const keys = Object.keys(a);
	if (keys.length !== Object.keys(b).length) return false;
	return keys.every((k) =>
		same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
	);
}

export function keepUnchanged() {
	let before = new Map<string, ChatTurn>();
	return (turns: ChatTurn[]) => {
		const next = turns.map((turn) => {
			const old = before.get(turn.id);
			return old && same(old, turn) ? old : turn;
		});
		before = new Map(next.map((turn) => [turn.id, turn]));
		return next;
	};
}
