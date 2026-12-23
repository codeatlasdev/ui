// Test fixture: `useEventStream` with inputs a test can change.
import { useEventStream } from "./use-event-stream.svelte.js";

export function mountStream(fetch: typeof globalThis.fetch, got: string[]) {
	const input = $state({ url: "https://x.test/a", enabled: true });
	let live!: ReturnType<typeof useEventStream>;
	const stop = $effect.root(() => {
		live = useEventStream(() => ({
			url: input.url,
			enabled: input.enabled,
			fetch,
			credentials: "include",
			events: { updated: (data) => got.push(data) },
		}));
	});
	return { input, live, stop };
}
