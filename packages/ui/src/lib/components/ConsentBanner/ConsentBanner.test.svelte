<script lang="ts">
	import type { Consent } from "../../analytics/consent.js";
	import ConsentBanner from "./ConsentBanner.svelte";

	let { consent }: { consent: Consent } = $props();
	let view = $state<"closed" | "choices" | "categories">("closed");
</script>

<button type="button" onclick={() => (view = "categories")}>Cookie preferences</button>
<output>{view}</output>
<ConsentBanner {consent} bind:view />
