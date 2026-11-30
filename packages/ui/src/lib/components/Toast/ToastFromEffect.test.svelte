<script lang="ts">
	import { toast } from "../../stores/toast.svelte.js";
	import Toaster from "./Toaster.svelte";

	// A toast raised from an effect, removed by its cleanup: what a preview or a page does on mount.
	$effect(() => {
		const id = toast.success("Review sent", { duration: 0 });
		return () => toast.remove(id);
	});
</script>

<Toaster inline />
