/**
 * Undo and redo over whole snapshots (the document is immutable, so a snapshot is a reference).
 * `record(prev, key)` stores the state before a change; consecutive records with the same `key`
 * (a drag, typing) make one step.
 */
export class History<T> {
	#undo: T[] = [];
	#redo: T[] = [];
	#lastKey: string | undefined;
	readonly #limit: number;
	readonly #notify: (() => void) | undefined;

	/** `onchange` runs after every change of what can be undone or redone (a reactive wrapper bumps a counter there). */
	constructor(limit = 200, onchange?: () => void) {
		this.#limit = limit;
		this.#notify = onchange;
	}

	get canUndo() {
		return this.#undo.length > 0;
	}
	get canRedo() {
		return this.#redo.length > 0;
	}

	record(prev: T, key?: string): void {
		const hadRedo = this.#redo.length > 0;
		this.#redo = [];
		if (key !== undefined && key === this.#lastKey && this.#undo.length > 0) {
			if (hadRedo) this.#notify?.();
			return;
		}
		this.#lastKey = key;
		this.#undo.push(prev);
		if (this.#undo.length > this.#limit) this.#undo.shift();
		this.#notify?.();
	}

	/** The state to go back to, or undefined; `current` becomes the redo target. */
	undo(current: T): T | undefined {
		const prev = this.#undo.pop();
		this.#lastKey = undefined;
		if (prev === undefined) return undefined;
		this.#redo.push(current);
		this.#notify?.();
		return prev;
	}

	redo(current: T): T | undefined {
		const next = this.#redo.pop();
		this.#lastKey = undefined;
		if (next === undefined) return undefined;
		this.#undo.push(current);
		this.#notify?.();
		return next;
	}

	clear(): void {
		this.#undo = [];
		this.#redo = [];
		this.#lastKey = undefined;
		this.#notify?.();
	}
}
