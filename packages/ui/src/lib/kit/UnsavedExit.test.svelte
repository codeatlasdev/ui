<script lang="ts">
	import type { DirtyGuard } from "../components/EditableSection/dirty-guard.svelte.js";
	import UnsavedGuard from "./unsaved-guard.svelte";
	let { onclose }: { onclose: () => void } = $props();
	let guard = $state<DirtyGuard>();
</script>

<button type="button" onclick={() => guard?.leave(onclose)}>Close panel</button>
<UnsavedGuard when bind:guard />
