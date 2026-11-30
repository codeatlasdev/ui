export type AutosaveState = "idle" | "saving" | "saved" | "error";

/**
 * Persists a field's value. Resolve `true` (or nothing) when it is stored, `false` to refuse it; a throw
 * counts as a refusal. `signal` aborts when a newer save or an Esc supersedes this one.
 */
export type OnSave<T> = (value: T, signal: AbortSignal) => Promise<boolean | void> | boolean | void;

/** How long "Saved" stays before the status goes back to idle. */
const SAVED_MS = 2000;

/**
 * The state machine behind `onsave` on `TextField`, `Select` and `Switch` (#1211): the last saved value,
 * the status, and one save in flight at a time (a newer save aborts the previous one, whose result is
 * then ignored, so answers never apply out of order).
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

	constructor(initial: T, onsave: () => OnSave<T> | undefined) {
		this.saved = initial;
		this.#onsave = onsave;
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
		let ok = false;
		try {
			ok = (await onsave(value, ctl.signal)) !== false;
		} catch {
			ok = false;
		}
		if (mine !== this.#seq) return;
		if (ok) {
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
