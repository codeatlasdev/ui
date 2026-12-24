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
		/** Height of the demo on a phone and on a desktop: what the stage keeps free while it loads. */
		room?: number[];
	}
	let { demo, path, label, failed, scheme, preset, width, cycle, room = [] }: Props = $props();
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
	data-waiting={demo || failed ? undefined : ""}
	style:--iv-stage-w={width === "fill" ? undefined : `${width}px`}
	style:--iv-room-phone={room[0] ? `${room[0]}px` : undefined}
	style:--iv-room={room[1] ? `${room[1]}px` : undefined}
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
		--iv-stage-min-h: 12rem;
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
	.iv-frame[data-waiting] > :global(.iv-stage) {
		min-height: max(var(--iv-stage-min-h), var(--iv-room-phone, 0px));
	}
	/* A demo that is there in a moment shows no note: two texts in a row are a flash. */
	.iv-stage__note {
		--iv-note-delay: 400ms;
		animation: iv-note var(--ca-duration-base) var(--ca-ease-standard) var(--iv-note-delay) backwards;
		margin: 0;
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-body2);
	}
	@keyframes iv-note {
		from { opacity: 0; }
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
			--iv-stage-min-h: 14rem;
		}
		.iv-frame > :global(.iv-stage) {
			padding: var(--ca-space-8);
		}
		.iv-frame[data-waiting] > :global(.iv-stage) {
			min-height: max(var(--iv-stage-min-h), var(--iv-room, 0px));
		}
	}
</style>
