<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import type { Snippet } from "svelte";
	import Image from "../components/Image/Image.svelte";
	import type { ImageFormat, ImageVariantUrl } from "../utils/image.js";
	import { commerce } from "../i18n/groups/commerce.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import type { HeadingLevel } from "../types.js";
	import type { Cents } from "../utils/money.js";
	import { useMoney } from "./money.svelte.js";
	import "./product-card.css";

	interface Common {
		/** ISO 4217 code. Default `BRL`. */
		currency?: string;
		/** BCP 47 tag for separators and symbol placement. Default `pt-BR`, or the active locale once `currency` is set. */
		locale?: string;
		title: string;
		/** Where the card goes. Without it the card is not a link. */
		href?: string;
		/**
		 * The picture. `alt` stays "" when the title already names the product (the usual case). `srcset`, `sizes`,
		 * `widths`, `variant`, `formats` and `priority` work as on `Image`.
		 */
		image?: {
			src: string;
			alt?: string;
			width: number;
			height: number;
			srcset?: string;
			sizes?: string;
			widths?: number[];
			variant?: ImageVariantUrl;
			formats?: ImageFormat[];
			priority?: boolean;
		};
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

	/**
	 * ProductCard: a product in a grid: picture, name, price and an add-to-cart action. The whole card opens
	 * `href` (the name is the one link; its hit area covers the card), the action stays its own button. Prices
	 * are minor units from the server: `compareAtCents` is the old price, drawn struck through, and
	 * `badge` is the server's words ("-20%", "New"); nothing here works out a discount.
	 *
	 *   <ProductCard title="Oak table" href="/p/oak-table" image={{ src: "/oak.jpg", alt: "", width: 640, height: 480 }}
	 *     priceCents={129900} compareAtCents={159900} badge="-19%" onadd={() => cart.add("oak-table")} />
	 *
	 * A card states a price: `priceCents`, or `priceText` ("Price on request"), which replaces the amount,
	 * `from` and the old price.
	 */
	type Props = Common &
		Omit<HTMLAttributes<HTMLElement>, "title" | "class"> &
		(
			| {
					/** The price now, minor units. Required without `priceText`. */
					priceCents: Cents;
					/** Words in place of the amount ("Price on request"). Required without `priceCents`. */
					priceText?: string;
			  }
			| { priceCents?: Cents; priceText: string }
		);

	let {
		title,
		href,
		image,
		priceCents,
		priceText,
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
			<Image
				src={image.src}
				alt={image.alt ?? ""}
				decorative={!image.alt}
				width={image.width}
				height={image.height}
				srcset={image.srcset}
				sizes={image.sizes}
				widths={image.widths}
				variant={image.variant}
				formats={image.formats}
				priority={image.priority}
				{ratio}
			/>
			{#if badge}<span class="ca-product-card__badge">{badge}</span>{/if}
		</div>
	{/if}
	<div class="ca-product-card__body">
		<svelte:element this={`h${headingLevel}`} class="ca-product-card__title">
			{#if href}<a class="ca-product-card__link" {href}>{title}</a>{:else}{title}{/if}
		</svelte:element>
		<p class="ca-product-card__price">
			{#if priceText !== undefined}
				<span class="ca-product-card__now">{priceText}</span>
			{:else}
				{#if from}<span class="ca-product-card__from">{t().commerce.from}</span>{/if}
				<span class="ca-product-card__now">{money(priceCents!)}</span>
				{#if compareAtCents !== undefined}
					<s class="ca-product-card__was"><span class="ca-sr-only">{t().commerce.was}{" "}</span>{money(compareAtCents)}</s>
				{/if}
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
