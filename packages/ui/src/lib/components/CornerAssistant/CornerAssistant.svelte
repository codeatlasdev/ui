<script lang="ts">
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import { cornerAssistant } from "../../i18n/groups/cornerAssistant.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import { fabSlots } from "../../stores/fab-slot.svelte.js";
	import "../bare-button.css";

	/**
	 * CornerAssistant: a help character fixed to a bottom corner, with a speech bubble. The character is
	 * whatever you draw (an inline SVG, an `<img>`, any markup): the kit ships none and names none.
	 *
	 * `side="auto"` takes the right corner and moves to the left while a `useFabSlot("right")` holder (a
	 * floating action button) is mounted. The bubble is a status region, so a screen reader hears it when it
	 * appears; Esc and the close button dismiss it (`bind:open`, `onclose`). The character walks back and
	 * forth a few pixels while motion is allowed: `prefers-reduced-motion: reduce`, or `walk={false}`, keeps
	 * it still and the bubble appears without an animation. It lifts above the shell's bottom bar and hides
	 * while the on-screen keyboard is open.
	 *
	 * With `onactivate` the character is a button named by `label`; its walk pauses on hover and focus.
	 *
	 *   <CornerAssistant bubble="Need a hand?">
	 *     {#snippet character()}<svg viewBox="0 0 40 40">…</svg>{/snippet}
	 *   </CornerAssistant>
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "children"> {
		/** The character: any markup. Without `onactivate` it is decoration (hidden from assistive tech). */
		character: Snippet;
		/** What the character says: a string, or a snippet for markup. Unset: no bubble. */
		bubble?: string | Snippet;
		/** `auto` (default) is the right corner, or the left one while `useFabSlot("right")` holds it. */
		side?: "auto" | "left" | "right";
		/** Whether the bubble is showing. Bindable; Esc and the close button set it to false. Default `true`. */
		open?: boolean;
		/** The character walks while motion is allowed. Default `true`. */
		walk?: boolean;
		/** Makes the character a button and runs on click, Enter or Space. */
		onactivate?: () => void;
		/** The name of that button. Default "Open assistant". */
		label?: string;
		/** Runs when the user dismisses the bubble. */
		onclose?: () => void;
		class?: string;
	}

	let {
		character,
		bubble,
		side = "auto",
		open = $bindable(true),
		walk = true,
		onclose,
		onactivate,
		label,
		class: className = "",
		...rest
	}: Props = $props();

	const t = useMessages(cornerAssistant);
	const corner = $derived(side === "auto" ? (fabSlots.taken("right") ? "left" : "right") : side);

	function dismiss() {
		open = false;
		onclose?.();
	}
	function onkeydown(e: KeyboardEvent) {
		if (e.key === "Escape" && open && bubble && !e.defaultPrevented) dismiss();
	}
</script>

<svelte:document {onkeydown} />

<div {...rest} class="ca-corner {className}" data-side={corner}>
	<svelte:element
		this={onactivate ? "button" : "div"}
		type={onactivate ? "button" : undefined}
		class={["ca-corner__character", onactivate && "ca-x-bare-button"]}
		aria-hidden={onactivate ? undefined : "true"}
		aria-label={onactivate ? (label ?? t().cornerAssistant.activate) : undefined}
		data-walking={walk ? "" : undefined}
		onclick={onactivate}
	>
		{@render character()}
	</svelte:element>
	{#if bubble}
		<div class="ca-corner__slot">
			<div role="status">
				{#if open}
					<div class="ca-corner__bubble">
						<span class="ca-corner__bubble-text">
							{#if typeof bubble === "string"}{bubble}{:else}{@render bubble()}{/if}
						</span>
					</div>
				{/if}
			</div>
			{#if open}
				<button type="button" class="ca-corner__close" aria-label={t().cornerAssistant.dismiss} onclick={dismiss}>
					<span aria-hidden="true">×</span>
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	:global(.ca-corner) {
		position: fixed;
		inset-block-end: calc(var(--ca-float-bottom, var(--ca-shell-inset-bottom, 0px)) + var(--ca-space-3));
		z-index: var(--ca-z-fixed);
		display: flex;
		align-items: flex-end;
		gap: var(--ca-space-2);
		max-inline-size: calc(100% - 2 * var(--ca-space-3));
		pointer-events: none;
		--ca-corner-dir: -1;
	}
	/* Physical sides: the corner is where a FAB is, whatever the writing direction. */
	:global(.ca-corner[data-side="right"]) { right: var(--ca-space-3); }
	:global(.ca-corner[data-side="left"]) { left: var(--ca-space-3); flex-direction: row-reverse; --ca-corner-dir: 1; }
	:global(:root[data-ca-keyboard] .ca-corner) { display: none; }
	:global(.ca-corner__character) {
		flex-shrink: 0;
		inline-size: var(--ca-corner-size, 4rem);
		block-size: var(--ca-corner-size, 4rem);
		pointer-events: auto;
	}
	:global(.ca-corner__character > *) { inline-size: 100%; block-size: 100%; }
	:global(.ca-corner__slot) {
		position: relative;
		min-inline-size: 0;
		margin-block-end: var(--ca-space-4);
	}
	:global(.ca-corner__bubble) {
		box-sizing: border-box;
		max-inline-size: min(var(--ca-corner-bubble-max-width, 18rem), 100%);
		padding: var(--ca-space-2) var(--ca-space-6) var(--ca-space-2) var(--ca-space-3);
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-floating, var(--ca-surface-overlay));
		box-shadow: var(--ca-shadow-md), inset 0 0 0 var(--ca-border-width) var(--ca-outline-default);
		color: var(--ca-text-primary);
		font-size: var(--ca-font-size-body2);
		line-height: var(--ca-line-height-body);
		pointer-events: auto;
		overflow-wrap: anywhere;
	}
	:global(.ca-corner__close) {
		position: absolute;
		inset-block-start: 0;
		inset-inline-end: 0;
		display: grid;
		place-items: center;
		inline-size: var(--ca-space-6);
		block-size: var(--ca-space-6);
		padding: 0;
		border: 0;
		border-radius: var(--ca-radius-pill);
		background: transparent;
		color: var(--ca-text-secondary);
		font: inherit;
		line-height: 1;
		pointer-events: auto;
	}
	:global(.ca-corner__close:hover) { background: var(--ca-action-hover); color: var(--ca-text-primary); }
	@media (pointer: coarse) {
		:global(.ca-corner__close) { inline-size: var(--ca-corner-close-size, 2.75rem); block-size: var(--ca-corner-close-size, 2.75rem); }
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(.ca-corner__character[data-walking]) {
			animation: ca-corner-walk calc(var(--ca-corner-character-duration, 4s) / max(var(--ca-motion-scale, 1), 0.01)) var(--ca-corner-character-ease, ease-in-out) infinite;
		}
		/* The target of a click stands still under the pointer or the keyboard focus. */
		:global(button.ca-corner__character:hover), :global(button.ca-corner__character:focus-visible) { animation-play-state: paused; }
		:global(.ca-corner__bubble) { animation: ca-corner-pop calc(var(--ca-corner-bubble-duration, 180ms) * var(--ca-motion-scale, 1)) var(--ca-corner-bubble-ease, ease-out); }
	}
	@keyframes -global-ca-corner-walk {
		0%, 100% { transform: translate(0, 0); }
		25% { transform: translate(calc(var(--ca-corner-dir) * var(--ca-corner-walk, 1.5rem) * 0.5), -0.125rem); }
		50% { transform: translate(calc(var(--ca-corner-dir) * var(--ca-corner-walk, 1.5rem)), 0); }
		75% { transform: translate(calc(var(--ca-corner-dir) * var(--ca-corner-walk, 1.5rem) * 0.5), -0.125rem); }
	}
	@keyframes -global-ca-corner-pop {
		from { opacity: 0; transform: translateY(0.25rem); }
		to { opacity: 1; transform: none; }
	}
	@media (forced-colors: active) {
		:global(.ca-corner__bubble) { border: 1px solid CanvasText; }
	}
}
</style>
