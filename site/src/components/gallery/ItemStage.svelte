<script lang="ts">
	import { ThemeIsland } from "@codeatlasdev/ui";
	import type { Component } from "svelte";
	import DemoMount from "./DemoMount.svelte";
	import type { StageScheme } from "./stage-protocol";
	import { subordinate } from "./subordinate";

	interface Props {
		demo: Component | null;
		path?: string;
		label: string;
		failed: boolean;
		/** Unset until the page is in the browser and the visitor's scheme is known. */
		scheme: StageScheme | undefined;
		preset: string;
		width: number | "fill";
		/** A new number mounts the demo again. */
		cycle: number;
	}
	let { demo, path, label, failed, scheme, preset, width, cycle }: Props = $props();
	const box = "iv-stage demo__preview demo__preview--stage";
</script>

{#snippet content()}
	{#if demo}
		{#key cycle}<DemoMount {demo} {path} />{/key}
	{:else if failed}
		<p class="iv-stage__note">This demo did not load. The docs page shows it too.</p>
	{:else}
		<p class="iv-stage__note">Loading the demo.</p>
	{/if}
{/snippet}

<div
	class="iv-frame"
	role="group"
	aria-label={label}
	style={width === "fill" ? undefined : `--iv-stage-w:${width}px`}
	{@attach subordinate}
>
	{#if scheme}
		<ThemeIsland {scheme} preset={preset || undefined} class={box}>{@render content()}</ThemeIsland>
	{:else}
		<div class={box}>{@render content()}</div>
	{/if}
</div>

<style>
	.iv-frame {
		--iv-stage-min-h: 15rem;
		/* A demo's own bottom bar is measured against the screen, not against its box: a shell in here would pad its
		   content by the distance to the bottom of the screen. Unset, the shell pads by the size of its bar. */
		--ca-inset-bottom: initial;
		--ca-float-bottom: initial;
		inline-size: 100%;
		max-inline-size: var(--iv-stage-w, 100%);
		margin-inline: auto;
		min-width: 0;
	}
	/* The docs preview's layout, which the demos are written for. `contain` keeps a demo's fixed parts in its box. */
	.iv-frame > :global(.iv-stage) {
		contain: layout;
		align-content: center;
		min-height: var(--iv-stage-min-h);
		margin: 0;
		padding: var(--ca-space-6) var(--ca-space-4);
		border-color: var(--ca-outline-subtle);
		/* A step below the page, so a card or a panel in the demo keeps its edge. */
		background: var(--ca-surface-sunken);
		overflow: auto;
	}
	.iv-stage__note {
		margin: 0;
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-body2);
	}
	/* Edge to edge on a phone only: where a scrollbar takes width, 100vw would scroll the page sideways. */
	@media (max-width: 599.98px) and (pointer: coarse) {
		.iv-frame {
			width: 100vw;
			max-inline-size: none;
			margin-inline: calc(50% - 50vw);
		}
		.iv-frame > :global(.iv-stage) {
			border-inline: 0;
			border-radius: 0;
		}
	}
	@media (min-width: 900px) {
		.iv-frame {
			--iv-stage-min-h: 20rem;
		}
		.iv-frame > :global(.iv-stage) {
			padding: var(--ca-space-8);
		}
	}
</style>
