// What `createResource` takes, and what counts as empty (split from resource.svelte.ts).

export interface ResourceOptions<T> {
	/**
	 * What counts as empty. Default: an empty array, `Set` or `Map`. A function decides for any shape
	 * (`(page) => page.items.length === 0`); `false` never reports `empty`.
	 */
	isEmpty?: boolean | ((data: T) => boolean);
	/** Start loading when the resource is created (in the browser only). `false` waits for `reload()`. @default true */
	immediate?: boolean;
	/**
	 * Loads again on a timer: `every(5000)` from `@codeatlasdev/ui/resource/refresh`. With it, a failed load keeps
	 * the data on screen (`stale`) instead of `state: "error"`.
	 */
	refresh?: Refresh<T>;
}

/** What `every()` returns: the resource hands it what it needs to reload quietly. */
export type Refresh<T> = (resource: {
	readonly state: string;
	readonly data: T | undefined;
	readonly error: unknown;
	reload(quiet: boolean): Promise<void>;
}) => void;

export const isCollection = (
	data: unknown
): data is readonly unknown[] | Set<unknown> | Map<unknown, unknown> =>
	Array.isArray(data) || data instanceof Set || data instanceof Map;

export const emptyCollection = (data: unknown): boolean =>
	isCollection(data) && !((data as Set<unknown>).size ?? (data as unknown[]).length);
