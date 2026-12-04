<script lang="ts">
	import { Card } from "../index.js";
	import { defineTheme, type GlassOptions, themeCSS } from "./define.js";

	let { glass }: { glass: GlassOptions } = $props();
	const css = $derived(themeCSS(defineTheme({ glass })));
</script>

<svelte:head>
	{@html `<style data-testid="glass-recipe-css">${css}</style>`}
</svelte:head>

<!-- A colourful, high-frequency backdrop: blur and edge only show over real content. -->
<div
	data-testid="matrix"
	style="width:360px;padding:var(--ca-space-6);background:
		radial-gradient(circle at 20% 25%, var(--ca-brand-main) 0 22%, transparent 23%),
		radial-gradient(circle at 80% 75%, var(--ca-semantic-info) 0 20%, transparent 21%),
		repeating-linear-gradient(45deg, var(--ca-outline-default) 0 2px, transparent 2px 12px),
		var(--ca-surface-base)"
>
	<Card title="Glass card" elevation={3} material="glass">
		<p>24px blur, 180% saturation, a specular top edge.</p>
	</Card>
</div>
