<script lang="ts">
	import StickyActions from "./StickyActions.svelte";

	/** The scroll box is measured before the bar mounts: `size` gives it the numbers a browser would. */
	let { size }: { size: (box: HTMLElement) => void } = $props();
	let ready = $state(false);
	const measure = (box: HTMLElement) => {
		size(box);
		ready = true;
	};
</script>

<div style="overflow-y: auto" {@attach measure}>
	{#if ready}<StickyActions><button type="button">Save</button></StickyActions>{/if}
</div>
