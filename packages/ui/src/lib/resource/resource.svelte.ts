// `createResource`: one async load as state. A reload in flight is aborted and its answer dropped, even if the
// loader ignored the signal, so the latest call always wins. Pair it with `<Boundary>`, which draws every state.

import { untrack } from "svelte";
import { emptyCollection, isCollection, type ResourceOptions } from "./resource-options.js";
export type { ResourceOptions };

export type ResourceState = "idle" | "loading" | "ready" | "empty" | "error";

export class Resource<T> {
	#state = $state<ResourceState>("idle");
	#data = $state.raw<T | undefined>();
	#error = $state.raw<unknown>();
	#updatedAt = $state.raw<Date | undefined>();
	#run = 0;
	#controller: AbortController | undefined;
	readonly #load: (signal: AbortSignal) => Promise<T>;
	readonly #isEmpty: ResourceOptions<T>["isEmpty"];

	constructor(load: (signal: AbortSignal) => Promise<T>, options: ResourceOptions<T> = {}) {
		this.#load = load;
		this.#isEmpty = options.isEmpty;
		if (options.immediate ?? true) {
			// The server paints the loading state; the load starts in the browser.
			this.#state = "loading";
			if (typeof window !== "undefined") void this.reload();
		}
		options.refresh?.(this);
	}

	/** `idle` before the first `reload()`; `loading` while a load is in flight; then `ready`, `empty` or `error`. */
	get state(): ResourceState {
		return this.#state;
	}

	/** The last successful answer. It stays while a reload is in flight, and when one fails (`stale`). */
	get data(): T | undefined {
		return this.#data;
	}

	/** Why the last load failed, until one succeeds (a reload does not clear it). With `data`, `state` stays `ready` or `empty`. */
	get error(): unknown {
		return this.#error;
	}

	/** `data` is older than the last attempt, which failed. */
	get stale(): boolean {
		return this.#error !== undefined && this.loaded;
	}

	/** When `data` arrived; `undefined` before the first answer. */
	get updatedAt(): Date | undefined {
		return this.#updatedAt;
	}

	/** There is `data`. */
	get loaded(): boolean {
		return this.#data !== undefined;
	}

	/** The data counts as empty (`isEmpty`). */
	get empty(): boolean {
		const d = this.#data;
		if (d === undefined) return false;
		const f = this.#isEmpty;
		return f === false ? false : typeof f === "function" ? f(d) : emptyCollection(d);
	}

	/** The resource holds a collection (an array, `Set`, `Map`, or `isEmpty` was given): it needs an `empty` state. */
	get collection(): boolean {
		return (
			this.#isEmpty !== false && (typeof this.#isEmpty === "function" || isCollection(this.#data))
		);
	}

	/**
	 * Loads again, dropping a load in flight. Safe inside `$effect` (`$effect(() => { id; resource.reload(); })`).
	 * Resolves when THIS load settles; never rejects (read `state` and `error`). `quiet`: no `loading` state.
	 */
	reload(quiet?: boolean): Promise<void> {
		return untrack(() => {
			this.#controller?.abort();
			const controller = new AbortController();
			this.#controller = controller;
			const run = ++this.#run;
			// The last error stays until an answer: the "not updated" note does not blink.
			if (!quiet) this.#state = "loading";
			// The executor turns a loader that throws into a rejection.
			return new Promise<T>((resolve) => resolve(this.#load(controller.signal))).then(
				(data) => {
					if (run !== this.#run) return;
					this.#data = data;
					this.#error = undefined;
					this.#updatedAt = new Date();
					this.#state = this.empty ? "empty" : "ready";
				},
				(error: unknown) => {
					if (run !== this.#run) return;
					this.#error = error;
					this.#state = this.#data === undefined ? "error" : this.empty ? "empty" : "ready";
				}
			);
		});
	}
}

/**
 * One async load as state. `load` receives an `AbortSignal` (pass it to `fetch`).
 *
 *   const invoices = createResource((signal) => fetch("/api/invoices", { signal }).then((r) => r.json()));
 *   <Boundary resource={invoices} shape="list:5">…</Boundary>
 */
export function createResource<T>(
	load: (signal: AbortSignal) => Promise<T>,
	options: ResourceOptions<T> = {}
): Resource<T> {
	return new Resource(load, options);
}
