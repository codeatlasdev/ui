<script lang="ts">
	// ─── Internal: a canvas chart plus its text alternative ──────────────────────────────────────────────
	// The canvas is a picture (`role="img"` named by `label`); the same data as a table sits next to it,
	// hidden on screen and read by assistive technology. Not exported.
	import type { EChartsOption } from "echarts";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import ChartCanvas from "./ChartCanvas.svelte";
	import type { ChartTable } from "./types.js";

	/** Other attributes go to the root `<div>`. */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "children"> {
		option: EChartsOption;
		/** Accessible name of the picture and caption of the table. */
		name: string;
		table: ChartTable;
		height: string;
		class?: string;
		/** `false` draws without entry or update animation; `prefers-reduced-motion: reduce` does the same on its own. */
		animate?: boolean;
		status: "ready" | "loading" | "empty";
		ghost?: "line" | "bar";
		emptyLabel?: string;
		emptyState?: Snippet;
	}

	let { option, name, table, height, class: className = "", animate = true, status, ghost = "bar", emptyLabel, emptyState, ...rest }: Props = $props();
</script>

<div {...rest} class="ca-chart-frame {className}">
	<!-- Only a ready chart is a picture: the loading and empty states name themselves. -->
	<div role={status === "ready" ? "img" : undefined} aria-label={status === "ready" ? name : undefined}>
		<ChartCanvas {option} {animate} {height} {status} {ghost} {emptyLabel} {emptyState} />
	</div>
	{#if status === "ready"}
		<table class="ca-sr-only">
			<caption>{name}</caption>
			<thead>
				<tr>{#each table.head as h (h)}<th scope="col">{h}</th>{/each}</tr>
			</thead>
			<tbody>
				{#each table.rows as row, r (r)}
					<tr>
						{#each row as cell, c (c)}
							{#if c === 0}<th scope="row">{cell}</th>{:else}<td>{cell}</td>{/if}
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-chart-frame { position: relative; min-width: 0; }
}
</style>
