<script lang="ts">
	import type { Component } from "svelte";

	interface Props {
		demo: Component;
		/** `<group>/<page>/<Variant>`, relative to `src/demos`. */
		path?: string;
	}
	let { demo: Demo, path = "" }: Props = $props();
	// These fill the window of an app: here the box is their window (`.demo-window`, site.css).
	const screen = $derived(/\/screen-recipes\/(Auth|Board|MasterDetail)$/.test(path));
</script>

{#if screen}
	<div class="demo-window"><Demo /></div>
{:else}
	<Demo />
{/if}
