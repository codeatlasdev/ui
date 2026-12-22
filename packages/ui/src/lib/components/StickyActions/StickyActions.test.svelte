<script lang="ts">
	import StickyActions from "./StickyActions.svelte";

	/** The scroll box is measured before the bar mounts: `size` gives it the numbers a browser would. */
	let { size, shown = true }: { size: (box: HTMLElement) => void; shown?: boolean } = $props();
	let ready = $state(false);
	const measure = (box: HTMLElement) => {
		size(box);
		ready = true;
	};
</script>

<div style="overflow-y: auto" data-scroller {@attach measure}>
	{#if ready && shown}<StickyActions><button type="button">Save</button></StickyActions>{/if}
</div>
