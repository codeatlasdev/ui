<script lang="ts">
	// ─── Internal: what an empty chart shows, a line of text over a baseline. The box around it names it. ───
	let { ghost, label }: { ghost: "line" | "bar" | "none"; label?: string } = $props();
</script>

{#if label}<span class="ca-chart-empty__label" aria-hidden="true">{label}</span>{/if}
<span class="ca-chart-ghost" data-alone={label ? undefined : ""} aria-hidden="true">
	{#if ghost === "bar"}{#each { length: 6 } as _, i (i)}<i data-ca-ghost-mark></i>{/each}{/if}
</span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  	/* A baseline, with short even stubs for bars: a chart that waits for data, never read as a value (#2235). */
  	.ca-chart-ghost {
  		display: flex;
  		align-items: flex-end;
  		justify-content: space-around;
  		width: 100%;
  		border-block-end: var(--ca-border-width) solid var(--ca-outline-strong, var(--ca-outline-default));
  	}
  	/* No words beside it (a sparkline): the line is the message, so it is >= 3:1 on every surface. */
  	.ca-chart-ghost[data-alone] { border-color: color-mix(in oklab, var(--ca-text-secondary) 85%, transparent); }
  	.ca-chart-ghost > i {
  		width: 9%;
  		height: var(--ca-space-2);
  		border-start-start-radius: var(--ca-radius-xs);
  		border-start-end-radius: var(--ca-radius-xs);
  		background: var(--ca-outline-default);
  	}
  	.ca-chart-empty__label {
  		margin-block: auto;
  		font-size: var(--ca-font-size-caption);
  		color: var(--ca-text-secondary);
  		text-align: center;
  	}
}
</style>
