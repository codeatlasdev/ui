import { type OnSave, SAVED_MS } from "./onsave.js";

export type { OnSave };
export type AutosaveState = "idle" | "saving" | "saved" | "error";

/**
 * The state machine behind `onsave` on `TextField`, `Select` and `Switch` (#1211): the last saved value,
 * the status, and one save in flight at a time (a newer save aborts the previous one, whose result is
 * then ignored, so answers never apply out of order). `restore` writes a value back into the field.
 */
export class Autosave<T> {
	state = $state<AutosaveState>("idle");
	/** The last value `onsave` accepted (the opening value until then). */
	saved: T;
	#seq = 0;
	#ctl: AbortController | undefined;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#hide: ReturnType<typeof setTimeout> | undefined;
	#onsave: () => OnSave<T> | undefined;
	#restore: (value: T) => void;

	constructor(initial: T, onsave: () => OnSave<T> | undefined, restore: (value: T) => void) {
		this.saved = initial;
		this.#onsave = onsave;
		this.#restore = restore;
	}

	get enabled() {
		return !!this.#onsave();
	}

	/** Save `value` now. Does nothing when it equals the saved one, unless `force` (a retry). */
	async save(value: T, force = false) {
		const onsave = this.#onsave();
		this.#cancelPending();
		if (!onsave || (!force && value === this.saved)) return;
		this.#ctl?.abort();
		const ctl = new AbortController();
		this.#ctl = ctl;
		const mine = ++this.#seq;
		this.state = "saving";
		let result: Awaited<ReturnType<OnSave<T>>>;
		try {
			result = await onsave(value, ctl.signal);
		} catch {
			result = false;
		}
		if (mine !== this.#seq) return;
		// A declined confirmation is an Esc: back to the saved value, idle, no error.
		if (result === "cancel") this.#restore(this.revert());
		else if (result !== false) {
			this.saved = value;
			this.state = "saved";
			this.#hide = setTimeout(() => {
				if (mine === this.#seq) this.state = "idle";
			}, SAVED_MS);
		} else this.state = "error";
	}

	/** Save `value` after `ms` of quiet; a later call restarts the wait. */
	schedule(value: T, ms: number) {
		this.#cancelPending();
		this.#timer = setTimeout(() => void this.save(value), ms);
	}

	/** Esc: drop what is pending or in flight and return the value to show again. */
	revert(): T {
		this.#cancelPending();
		this.#ctl?.abort();
		this.#seq++;
		this.state = "idle";
		return this.saved;
	}

	destroy() {
		this.#cancelPending();
		this.#ctl?.abort();
		this.#seq++;
	}

	#cancelPending() {
		clearTimeout(this.#timer);
		clearTimeout(this.#hide);
	}
}
