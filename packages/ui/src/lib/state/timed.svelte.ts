// ─── Debounced / Throttled: a value that follows another one, later ──────────

/** What `Debounced` and `Throttled` share: `current` follows `source()` through `schedule`. */
abstract class Timed<T> {
	#value = $state.raw<T>() as T;
	#timer: ReturnType<typeof setTimeout> | undefined;

	protected constructor(
		protected readonly source: () => T,
		protected readonly ms: number
	) {
		this.#value = source();
		let first = true;
		$effect(() => {
			const next = source();
			if (first) {
				first = false;
				return;
			}
			this.follow(next);
		});
		$effect(() => () => clearTimeout(this.#timer));
	}

	/** Decides when `next` becomes `current`. */
	protected abstract follow(next: T): void;

	protected get timer() {
		return this.#timer;
	}

	protected set timer(t: ReturnType<typeof setTimeout> | undefined) {
		this.#timer = t;
	}

	protected commit(next: T): void {
		this.#value = next;
	}

	/** The value, `ms` after `source` last changed (Debounced) or at most once per `ms` (Throttled). */
	get current(): T {
		return this.#value;
	}

	/** Drops the change that is waiting. */
	cancel(): void {
		clearTimeout(this.#timer);
		this.#timer = undefined;
	}

	/** Sets `current` now and drops the change that is waiting. */
	set(next: T): void {
		this.cancel();
		this.#value = next;
	}
}

/**
 * `current` is `source()` once it has not changed for `ms`: a search box that asks the server after the
 * person stops typing. Create it while a component initialises (it owns an `$effect`).
 *
 *   const query = new Debounced(() => text, 300);   // query.current
 */
export class Debounced<T> extends Timed<T> {
	constructor(source: () => T, ms = 300) {
		super(source, ms);
	}

	protected follow(next: T): void {
		this.cancel();
		this.timer = setTimeout(() => this.commit(next), this.ms);
	}
}

/**
 * `current` is `source()` at most once every `ms`; the last change always lands, at the end of the window.
 *
 *   const scroll = new Throttled(() => y, 100);   // scroll.current
 */
export class Throttled<T> extends Timed<T> {
	#last = 0;
	#pending: { value: T } | undefined;

	constructor(source: () => T, ms = 100) {
		super(source, ms);
	}

	protected follow(next: T): void {
		const wait = this.ms - (Date.now() - this.#last);
		if (wait <= 0 && this.timer === undefined) {
			this.#last = Date.now();
			this.commit(next);
			return;
		}
		this.#pending = { value: next };
		if (this.timer !== undefined) return;
		this.timer = setTimeout(
			() => {
				this.timer = undefined;
				this.#last = Date.now();
				if (this.#pending) this.commit(this.#pending.value);
				this.#pending = undefined;
			},
			Math.max(wait, 0)
		);
	}

	override cancel(): void {
		super.cancel();
		this.#pending = undefined;
	}
}
