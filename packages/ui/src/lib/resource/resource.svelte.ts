// ─── createResource: one async load as state ─────────────────────────────────
// `idle | loading | ready | empty | error`, rune-backed. A reload while another load is in flight aborts
// it (AbortController) and drops its answer even if the loader ignored the signal, so the latest call
// always wins. Pair it with `<Boundary>`, which draws every state.

import { untrack } from "svelte";

export type ResourceState = "idle" | "loading" | "ready" | "empty" | "error";

export interface ResourceOptions<T> {
	/**
	 * What counts as empty. Default: an empty array, `Set` or `Map`. A function decides for any shape
	 * (`(page) => page.items.length === 0`); `false` never reports `empty`.
	 */
	isEmpty?: boolean | ((data: T) => boolean);
	/** Start loading when the resource is created (in the browser only). `false` waits for `reload()`. @default true */
	immediate?: boolean;
}

const isCollection = (
	data: unknown
): data is readonly unknown[] | Set<unknown> | Map<unknown, unknown> =>
	Array.isArray(data) || data instanceof Set || data instanceof Map;

const emptyCollection = (data: unknown): boolean =>
	Array.isArray(data)
		? data.length === 0
		: data instanceof Set || data instanceof Map
			? data.size === 0
			: false;

export class Resource<T> {
	#state = $state<ResourceState>("idle");
	#data = $state.raw<T | undefined>();
	#error = $state.raw<unknown>();
	#run = 0;
	#controller: AbortController | undefined;
	readonly #load: (signal: AbortSignal) => Promise<T>;
	readonly #isEmpty: ResourceOptions<T>["isEmpty"];

	constructor(load: (signal: AbortSignal) => Promise<T>, options: ResourceOptions<T> = {}) {
		this.#load = load;
		this.#isEmpty = options.isEmpty;
		if (options.immediate ?? true) {
			// Server-side the first paint is the loading state; the load itself starts in the browser.
			this.#state = "loading";
			if (typeof window !== "undefined") void this.reload();
		}
	}

	/** `idle` before the first `reload()`; `loading` while a load is in flight; then `ready`, `empty` or `error`. */
	get state(): ResourceState {
		return this.#state;
	}

	/** The last successful answer. It stays while a reload is in flight; an error clears it. */
	get data(): T | undefined {
		return this.#data;
	}

	/** Why the last load failed; `undefined` otherwise. */
	get error(): unknown {
		return this.#error;
	}

	/** A load has succeeded and no failure followed it. */
	get loaded(): boolean {
		return this.#data !== undefined;
	}

	/** The data is there and counts as empty (`isEmpty`). */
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
	 * Loads again. A load still in flight is aborted and its answer is dropped. Safe inside `$effect`
	 * (it reads no state there), so `$effect(() => { id; resource.reload(); })` reloads when `id` changes.
	 * Resolves when THIS load settles; never rejects (read `state` and `error`).
	 */
	reload(): Promise<void> {
		return untrack(() => {
			this.#controller?.abort();
			const controller = new AbortController();
			this.#controller = controller;
			const run = ++this.#run;
			this.#error = undefined;
			this.#state = "loading";
			let pending: Promise<T>;
			try {
				pending = Promise.resolve(this.#load(controller.signal));
			} catch (e) {
				pending = Promise.reject(e);
			}
			return pending.then(
				(data) => {
					if (run !== this.#run) return;
					this.#data = data;
					this.#state = this.empty ? "empty" : "ready";
				},
				(error: unknown) => {
					if (run !== this.#run) return;
					this.#data = undefined;
					this.#error = error;
					this.#state = "error";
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
