<script lang="ts">
	import type { NavMoreSheetProps } from "./types.js";

	let { open = $bindable(false), modules, rest, activeIndex, close, onPick }: NavMoreSheetProps = $props();
</script>

{#if open}
	<div role="dialog" aria-label="Probe" style="position:fixed;top:0;left:0;z-index:9999;background:white">
		<p data-testid="all">{modules.map((m) => m.label).join(",")}</p>
		<p data-testid="rest">{rest.map((m) => m.label).join(",")}</p>
		<p data-testid="active">{modules[activeIndex]?.label}</p>
		<button type="button" onclick={close}>Close probe</button>
		<button type="button" onclick={() => onPick(0)}>Pick first</button>
	</div>
{/if}
