// The undo history of the studio: past, present and future states, with the edits of one drag as a single step.
import type { StudioState } from "./studio-state";

export interface History {
	past: StudioState[];
	present: StudioState;
	future: StudioState[];
	/** Key of the last coalesced edit (`radius`, `brand`): same key within `COALESCE_MS` extends one step. */
	key?: string;
	at: number;
}

export const HISTORY_LIMIT = 100;
export const COALESCE_MS = 600;

export const createHistory = (present: StudioState): History => ({
	past: [],
	present,
	future: [],
	at: 0,
});

/** Commit `next`. Consecutive edits of the same `key` inside `COALESCE_MS` become one undo step. */
export function commit(h: History, next: StudioState, key?: string, now = Date.now()): History {
	if (JSON.stringify(next) === JSON.stringify(h.present)) return h;
	const merge = key !== undefined && key === h.key && now - h.at < COALESCE_MS && h.past.length > 0;
	return {
		past: merge ? h.past : [...h.past, h.present].slice(-HISTORY_LIMIT),
		present: next,
		future: [],
		key,
		at: now,
	};
}

export function undo(h: History): History {
	const prev = h.past[h.past.length - 1];
	if (!prev) return h;
	return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future], at: 0 };
}

export function redo(h: History): History {
	const [next, ...rest] = h.future;
	if (!next) return h;
	return { past: [...h.past, h.present], present: next, future: rest, at: 0 };
}

/**
 * A slider fires at pointer rate. Edits are merged into one pending patch and applied once per
 * frame, so a drag costs one state change, one CSS rewrite and one undo step.
 */
export function frameBatch(apply: (patch: Partial<StudioState>, key?: string) => void) {
	let pending: Partial<StudioState> | null = null;
	let pendingKey: string | undefined;
	let frame = 0;
	const drop = () => {
		cancelAnimationFrame(frame);
		frame = 0;
		pending = null;
	};
	const flush = () => {
		const patch = pending;
		drop();
		if (patch) apply(patch, pendingKey);
	};
	return {
		add(patch: Partial<StudioState>, key?: string) {
			pending = { ...pending, ...patch };
			pendingKey = key;
			if (!frame) frame = requestAnimationFrame(flush);
		},
		flush,
		drop,
	};
}
