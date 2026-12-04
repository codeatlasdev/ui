<script lang="ts">
	import type { PushFlow, PushState } from "./push.svelte.js";
	import PushPrompt from "./PushPrompt.svelte";

	let { state = "idle", calls }: { state?: PushState; calls: string[] } = $props();
	const flow: PushFlow = {
		get state() {
			return state;
		},
		error: new Error("server said 500"),
		ready: Promise.resolve(),
		enable: async () => (calls.push("enable"), true),
		disable: async () => void calls.push("disable"),
		refresh: async () => void calls.push("refresh"),
		destroy() {},
	};
</script>

<PushPrompt {flow} />
