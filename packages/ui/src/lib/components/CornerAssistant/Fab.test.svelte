<script lang="ts">
	import { type FabSide, useFabSlot } from "../../stores/fab-slot.svelte.js";

	let { side }: { side: FabSide } = $props();
	// svelte-ignore state_referenced_locally: a harness, the side is fixed for its lifetime
	useFabSlot(side);
</script>

<button type="button" class="fab">Add</button>
