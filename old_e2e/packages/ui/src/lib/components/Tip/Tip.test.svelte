<script lang="ts">
	import Tip from "./Tip.svelte";

	let { id, userId, ondismiss }: { id: string; userId?: string; ondismiss?: () => void } = $props();
</script>

<Tip {id} {userId} {ondismiss} title="Tip">Exports run overnight.</Tip>
