import type { Resource, ResourceState } from "../../resource/resource.svelte.js";

/** What `Boundary` reads of a query result (a TanStack Query result fits). */
export interface BoundaryQuery<T> {
	data: T | undefined;
	error: unknown;
	isPending: boolean;
	refetch: () => unknown;
}

const nothing = (data: unknown) =>
	Array.isArray(data)
		? data.length === 0
		: (data instanceof Set || data instanceof Map) && data.size === 0;

/** A resource or a query as one shape; a query keeps its data through a failed refetch. */
export function boundarySource<T>(
	resource: Resource<T> | undefined,
	query: BoundaryQuery<T> | undefined,
	emptyWhen: ((data: T) => boolean) | undefined
) {
	if (query) {
		const { data, error, isPending } = query;
		const state: ResourceState =
			data !== undefined
				? (emptyWhen ?? nothing)(data)
					? "empty"
					: "ready"
				: error !== null && error !== undefined
					? "error"
					: isPending
						? "loading"
						: "idle";
		return {
			state,
			data,
			error,
			empty: state === "empty",
			collection: Array.isArray(data),
			stale: false,
		};
	}
	if (!resource)
		throw new Error(
			"Boundary: pass `resource={createResource(...)}` or `query={yourQueryResult}`."
		);
	const { state, data, error, empty, collection, stale, updatedAt } = resource;
	return { state, data, error, empty, collection, stale, updatedAt };
}
