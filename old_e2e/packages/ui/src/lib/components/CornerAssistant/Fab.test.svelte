<script lang="ts">
	import { type FabSide, useFabSlot } from "../../stores/fab-slot.svelte.js";

	let { side }: { side: FabSide } = $props();
	// A harness: the side is fixed for its lifetime.
	// svelte-ignore state_referenced_locally
	useFabSlot(side);
</script>

<button type="button" class="fab">Add</button>
