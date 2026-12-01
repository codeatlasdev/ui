<script lang="ts">
	import EmailBuilder from "./EmailBuilder.svelte";
	import type { EmailDesign } from "./email.js";

	let { initial, changes = [] }: { initial: EmailDesign; changes?: EmailDesign[] } = $props();
	// svelte-ignore state_referenced_locally
	let design = $state<EmailDesign>(initial);
</script>

<EmailBuilder bind:design label="Welcome email" onchange={(d) => changes.push($state.snapshot(d) as EmailDesign)} />
<output data-testid="json">{JSON.stringify(design)}</output>
