<script lang="ts">
	import { onMount } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	/**
	 * EnvBanner: a small fixed label that tells everyone which environment (or account kind) they are in,
	 * so a staging tab is never mistaken for production.
	 *
	 * It sits on the bottom edge of the viewport, never over the header, and never takes a click or a tap
	 * (`pointer-events: none`). It is drawn only after the page mounts: the server HTML and the first
	 * client paint carry nothing, so a build cached or prerendered for one environment never ships
	 * another's label.
	 *
	 *   {#if env !== "production"}<EnvBanner label={env} tone="warning" />{/if}
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "children"> {
		/** The text: "Staging", "Development", "Sandbox". */
		label: string;
		/** Colour of the label. Default `warning`. */
		tone?: "info" | "success" | "warning" | "danger";
		/**
		 * `line`: a thin line on the top edge instead of the pill, so it never covers navigation; the label stays
		 * for screen readers. Default `pill`.
		 */
		variant?: "pill" | "line";
		class?: string;
	}

	let { label, tone = "warning", variant = "pill", class: className = "", ...rest }: Props = $props();

	// Not in the server HTML and not in the first client paint (hydration matches the empty markup).
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
</script>

{#if mounted}
	<div {...rest} class="ca-env-banner {className}" data-tone={tone} data-variant={variant}><span class={{ "ca-sr-only": variant === "line" }}>{label}</span></div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	:global(.ca-env-banner) {
		position: fixed;
		inset-inline-start: var(--ca-space-2);
		inset-block-end: max(var(--ca-space-2), env(safe-area-inset-bottom), var(--ca-float-bottom, 0px));
		z-index: var(--ca-z-snackbar);
		box-sizing: border-box;
		max-inline-size: calc(100% - 2 * var(--ca-space-2));
		padding: 0 var(--ca-space-2);
		border: var(--ca-border-width) solid var(--ca-env-banner-fill, var(--ca-semantic-warning-fill, var(--ca-semantic-warning)));
		border-radius: var(--ca-radius-pill);
		background: var(--ca-env-banner-fill, var(--ca-semantic-warning-fill, var(--ca-semantic-warning)));
		color: var(--ca-env-banner-on, var(--ca-semantic-warning-contrast));
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
		line-height: calc(var(--ca-space-5) - 2 * var(--ca-border-width));
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		pointer-events: none;
		user-select: none;
	}
	:global(.ca-env-banner[data-tone="info"]) { --ca-env-banner-fill: var(--ca-semantic-info-fill, var(--ca-semantic-info)); --ca-env-banner-on: var(--ca-semantic-info-contrast); }
	:global(.ca-env-banner[data-tone="success"]) { --ca-env-banner-fill: var(--ca-semantic-success-fill, var(--ca-semantic-success)); --ca-env-banner-on: var(--ca-semantic-success-contrast); }
	:global(.ca-env-banner[data-tone="danger"]) { --ca-env-banner-fill: var(--ca-semantic-error-fill); --ca-env-banner-on: var(--ca-semantic-error-contrast); }
	:global(.ca-env-banner[data-variant="line"]) {
		inset: env(safe-area-inset-top) 0 auto 0;
		max-inline-size: none;
		block-size: var(--ca-env-banner-line, var(--ca-border-width-focus));
		padding: 0;
		border-width: 0;
		border-radius: 0;
	}
	@media (forced-colors: active) {
		:global(.ca-env-banner[data-variant="line"]) { border-block-start: var(--ca-env-banner-line, var(--ca-border-width-focus)) solid CanvasText; }
	}
	@media print {
		:global(.ca-env-banner) { display: none; }
	}
}
</style>
