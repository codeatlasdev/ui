// ─── defineStore(): app state per component tree, not per module ─────────────
// A module-level store is one object for every request a server renders, so one user's state shows up in
// another's page. A store defined here lives in the context of the component that creates it: one instance per
// render, per tree. `resetAllStores()` puts every live one back to its initial state (logout).

import { getContext, onDestroy, setContext } from "svelte";

export interface DefineStoreOptions {
	/** Names the store in the error thrown when it is read outside its provider. @default "store" */
	name?: string;
}

/** An instance that can be swapped for a new one while everyone keeps holding the same object. */
class Slot<T extends object> {
	#instance = $state.raw<T>() as T;
	readonly view: T;

	constructor(
		private readonly make: () => T,
		first: T
	) {
		this.#instance = first;
		this.view = new Proxy({} as T, {
			get: (_, key) => {
				const inst = this.#instance;
				const value = Reflect.get(inst, key, inst);
				return typeof value === "function" ? value.bind(inst) : value;
			},
			set: (_, key, value) => Reflect.set(this.#instance, key, value, this.#instance),
			has: (_, key) => Reflect.has(this.#instance, key),
			deleteProperty: (_, key) => Reflect.deleteProperty(this.#instance, key),
			ownKeys: () => Reflect.ownKeys(this.#instance),
			getOwnPropertyDescriptor: (_, key) => {
				const d = Reflect.getOwnPropertyDescriptor(this.#instance, key);
				return d && { ...d, configurable: true };
			},
			getPrototypeOf: () => Reflect.getPrototypeOf(this.#instance),
		});
	}

	reset(): void {
		const old = this.#instance as { dispose?: () => void };
		this.#instance = this.make();
		old.dispose?.();
	}
}

/** The stores that exist now in the browser (a server never registers: its renders end with their tree). */
const live = new Set<Slot<object>>();

/**
 * A store with one instance per component tree. Returns `[getStore, setStore]`:
 *
 *   const [getEditor, setEditor] = defineStore(() => new EditorState(), { name: "editor" });
 *   // layout: setEditor();            // creates the instance and puts it in this tree's context
 *   // anywhere below: getEditor().open(id);
 *
 * `setStore(instance?)` runs during component init and returns the store; pass an instance to provide one you
 * made yourself (a test, a value from `load`). `getStore()` throws a clear error when no parent provided one.
 * The class holds `$state` / `$derived`; give it a `dispose()` to release timers when the store is reset or
 * its tree goes away.
 */
export function defineStore<T extends object>(
	create: () => T,
	options: DefineStoreOptions = {}
): [get: () => T, set: (instance?: T) => T] {
	const name = options.name ?? "store";
	const key = Symbol(name);
	const get = () => {
		const store = getContext<T | undefined>(key);
		if (!store)
			throw new Error(
				`defineStore "${name}": read outside its provider. Call the setter (set${name[0]?.toUpperCase()}${name.slice(1)}()) in a parent component first.`
			);
		return store;
	};
	const set = (instance?: T) => {
		const slot = new Slot(create, instance ?? create());
		setContext(key, slot.view);
		if (typeof window !== "undefined") {
			live.add(slot);
			onDestroy(() => {
				live.delete(slot);
				(slot.view as { dispose?: () => void }).dispose?.();
			});
		}
		return slot.view;
	};
	return [get, set];
}

/**
 * Puts every live store back to a fresh instance from its factory: state that holds what the signed-in
 * person saw (a selection, a screen's text) must not survive a logout in a single-page app. Components keep
 * the store they already hold; it now reads the new state.
 */
export function resetAllStores(): void {
	for (const slot of live) slot.reset();
}
