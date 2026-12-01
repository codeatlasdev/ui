<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import type { Snippet } from "svelte";
	import Image from "../components/Image/Image.svelte";
	import { commerce } from "../i18n/groups/commerce.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import type { HeadingLevel } from "../types.js";
	import type { Cents } from "../utils/money.js";
	import { useMoney } from "./money.svelte.js";

	/**
	 * ProductCard: a product in a grid: picture, name, price and an add-to-cart action. The whole card opens
	 * `href` (the name is the one link; its hit area covers the card), the action stays its own button. Prices
	 * are minor units from the server: `compareAtCents` is the old price, drawn struck through, and
	 * `badge` is the server's words ("-20%", "New"); nothing here works out a discount.
	 *
	 *   <ProductCard title="Oak table" href="/p/oak-table" image={{ src: "/oak.jpg", alt: "", width: 640, height: 480 }}
	 *     priceCents={129900} compareAtCents={159900} badge="-19%" onadd={() => cart.add("oak-table")} />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLElement>, "title" | "class"> {
		/** ISO 4217 code. Default `BRL`. */
		currency?: string;
		/** BCP 47 tag for separators and symbol placement. Default `pt-BR`, or the active locale once `currency` is set. */
		locale?: string;
		title: string;
		/** Where the card goes. Without it the card is not a link. */
		href?: string;
		/** The picture. `alt` stays "" when the title already names the product (the usual case). */
		image?: { src: string; alt?: string; width: number; height: number };
		/** The price now, minor units. */
		priceCents: Cents;
		/** The price before, minor units, shown struck through. */
		compareAtCents?: Cents;
		/** "From R$ 10,00": the price is the lowest of several (a size or tier list). */
		from?: boolean;
		/** A short label over the picture, the server's words. */
		badge?: string;
		/** Out of stock: the card dims, the action says why it is unavailable. */
		unavailable?: boolean;
		/** The add-to-cart button was pressed. Omit it (and `actions`) for a card that only links. */
		onadd?: () => void;
		/** The add action is busy. */
		adding?: boolean;
		/** Replaces the add button, for a `QtyStepper` or a variant picker. */
		actions?: Snippet;
		/** A line under the price: rating, delivery, stock. */
		meta?: Snippet;
		/** Default 3. */
		headingLevel?: HeadingLevel;
		/** Picture ratio, width / height. Default 1. */
		ratio?: number;
		class?: string;
	}

	let {
		title,
		href,
		image,
		priceCents,
		compareAtCents,
		from = false,
		badge,
		unavailable = false,
		onadd,
		adding = false,
		actions,
		meta,
		headingLevel = 3,
		ratio = 1,
		currency,
		locale,
		class: className = "",
		...rest
	}: Props = $props();
	const t = useMessages(commerce);
	const money = useMoney(() => ({ currency, locale }));
</script>

<article {...rest} class="ca-product-card {className}" data-unavailable={unavailable ? "" : undefined}>
	{#if image}
		<div class="ca-product-card__media">
			<Image src={image.src} alt={image.alt ?? ""} decorative={!image.alt} width={image.width} height={image.height} {ratio} />
			{#if badge}<span class="ca-product-card__badge">{badge}</span>{/if}
		</div>
	{/if}
	<div class="ca-product-card__body">
		<svelte:element this={`h${headingLevel}`} class="ca-product-card__title">
			{#if href}<a class="ca-product-card__link" {href}>{title}</a>{:else}{title}{/if}
		</svelte:element>
		<p class="ca-product-card__price">
			{#if from}<span class="ca-product-card__from">{t().commerce.from}</span>{/if}
			<span class="ca-product-card__now">{money(priceCents)}</span>
			{#if compareAtCents !== undefined}
				<s class="ca-product-card__was"><span class="ca-sr-only">{t().commerce.was}{" "}</span>{money(compareAtCents)}</s>
			{/if}
		</p>
		{#if meta}<div class="ca-product-card__meta">{@render meta()}</div>{/if}
		{#if actions}
			<div class="ca-product-card__actions">{@render actions()}</div>
		{:else if onadd}
			<button
				type="button"
				class="ca-product-card__add"
				aria-disabled={unavailable || adding ? "true" : undefined}
				aria-busy={adding || undefined}
				onclick={() => !(unavailable || adding) && onadd()}
			>
				{unavailable ? t().commerce.unavailable : t().commerce.addToCart}<span class="ca-sr-only"> ({title})</span>
			</button>
		{/if}
	</div>
</article>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-product-card {
		position: relative;
		display: flex;
		flex-direction: column;
		border: var(--ca-border-width) solid var(--ca-outline-subtle);
		border-radius: var(--ca-radius-lg);
		overflow: hidden;
		transition: border-color var(--ca-paint-fast) var(--ca-ease-standard);
	}
	.ca-product-card:hover { border-color: var(--ca-outline-default); }
	.ca-product-card__media { position: relative; }
	.ca-product-card__media :global(img) { display: block; inline-size: 100%; }
	.ca-product-card[data-unavailable] .ca-product-card__media { opacity: 0.55; }
	.ca-product-card__badge {
		position: absolute;
		inset-block-start: var(--ca-space-2);
		inset-inline-start: var(--ca-space-2);
		padding: var(--ca-space-0-5) var(--ca-space-2);
		border-radius: var(--ca-radius-pill);
		background: var(--ca-brand-fill);
		color: var(--ca-brand-contrast);
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
	}
	.ca-product-card__body {
		display: flex;
		flex-direction: column;
		flex: 1;
		gap: var(--ca-space-2);
		padding: var(--ca-space-3);
	}
	.ca-product-card__title {
		margin: 0;
		font-size: var(--ca-font-size-body1);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-primary);
	}
	.ca-product-card__link { color: inherit; text-decoration: none; }
	/* The name is the card's one link: its hit area is stretched over the whole card; buttons sit above it. */
	.ca-product-card__link::after { content: ""; position: absolute; inset: 0; }
	.ca-product-card__price {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--ca-space-1) var(--ca-space-2);
		margin: 0;
		font-variant-numeric: tabular-nums;
	}
	.ca-product-card__from { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
	.ca-product-card__now { font-size: var(--ca-font-size-h5); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
	.ca-product-card__was { font-size: var(--ca-font-size-body2); color: var(--ca-text-hint); }
	.ca-product-card__meta { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
	.ca-product-card__actions,
	.ca-product-card__add { position: relative; z-index: 1; margin-block-start: auto; }
	.ca-product-card__add {
		min-block-size: var(--ca-control-height);
		padding-inline: var(--ca-space-4);
		border: 0;
		border-radius: var(--ca-radius-md);
		background: var(--ca-brand-fill);
		color: var(--ca-brand-contrast);
		font: inherit;
		font-size: var(--ca-font-size-button);
		font-weight: var(--ca-font-weight-semibold);
	}
	.ca-product-card__add:hover { filter: brightness(1.08); }
	.ca-product-card__add[aria-disabled="true"] { background: var(--ca-action-disabled-bg); color: var(--ca-text-disabled); filter: none; }
	@media (pointer: coarse) { .ca-product-card__add { min-block-size: var(--ca-touch-target); } }
	@media (prefers-reduced-motion: reduce) {
		.ca-product-card { transition: none; }
	}
}
</style>
