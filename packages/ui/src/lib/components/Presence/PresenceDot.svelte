<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { presence } from "../../i18n/groups/presence.js";
	import { useMessages } from "../../i18n/state.svelte.js";

	/**
	 * PresenceDot: who is around. `online` is a solid green dot, `idle` a half-filled amber one, `offline` a
	 * hollow ring: the shapes differ, so they read without colour. Size: `--ca-presence-size`. All three take the same box, so an avatar or a row never shifts when someone comes or goes; the
	 * caller never has to handle a missing dot. Each state is a named image ("Online", "Away", "Offline"),
	 * unless `decorative` (the state is already written next to it).
	 *
	 *   <span style="position: relative"><Avatar alt="Ana" /><PresenceDot overlay state="online" /></span>
	 */
	interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, "class" | "children"> {
		state: "online" | "idle" | "offline";
		/** Hide it from assistive tech: the state is written beside it. */
		decorative?: boolean;
		/** Pin it to the bottom-end corner of the nearest positioned ancestor (an avatar anchor). */
		overlay?: boolean;
		class?: string;
	}

	let { state, decorative = false, overlay = false, class: className = "", ...rest }: Props = $props();
	const t = useMessages(presence);
</script>

<span
	{...rest}
	class="ca-presence {className}"
	data-state={state}
	data-overlay={overlay ? "" : undefined}
	role={decorative ? undefined : "img"}
	aria-label={decorative ? undefined : t().presence.state[state]}
	aria-hidden={decorative ? "true" : undefined}
></span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	:global(.ca-presence) {
		display: inline-block;
		box-sizing: border-box;
		inline-size: var(--ca-presence-size, 0.625rem);
		block-size: var(--ca-presence-size, 0.625rem);
		flex-shrink: 0;
		border-radius: var(--ca-radius-round, 50%);
		border: var(--ca-border-width-strong) solid var(--ca-bg-body);
		box-shadow: 0 0 0 var(--ca-border-width) var(--ca-presence-color, transparent);
		background: var(--ca-presence-color, transparent);
	}
	:global(.ca-presence[data-state="online"]) { --ca-presence-color: var(--ca-semantic-success); }
	/* Half filled: a third shape, next to the solid disc and the ring. */
	:global(.ca-presence[data-state="idle"]) {
		--ca-presence-color: var(--ca-semantic-warning);
		background: linear-gradient(var(--ca-bg-body) 50%, var(--ca-presence-color) 50%);
	}
	/* Hollow: the ring is the state, so it reads without colour. */
	:global(.ca-presence[data-state="offline"]) {
		--ca-presence-color: var(--ca-outline-default);
		background: var(--ca-bg-body);
	}
	:global(.ca-presence[data-overlay]) {
		position: absolute;
		inset-block-end: 0;
		inset-inline-end: 0;
	}
	@media (forced-colors: active) {
		:global(.ca-presence) { forced-color-adjust: none; border-color: Canvas; box-shadow: 0 0 0 1px CanvasText; }
		:global(.ca-presence[data-state="online"]) { background: Highlight; }
		:global(.ca-presence[data-state="idle"]) { background: linear-gradient(Canvas 50%, CanvasText 50%); }
		:global(.ca-presence[data-state="offline"]) { background: Canvas; }
	}
}
</style>
