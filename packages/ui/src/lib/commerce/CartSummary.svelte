<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import type { Snippet } from "svelte";
	import { commerce } from "../i18n/groups/commerce.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import type { HeadingLevel } from "../types.js";
	import type { Cents } from "../utils/money.js";
	import { useMoney } from "./money.svelte.js";

	export interface SummaryLine {
		label: string;
		/** Minor units, signed: a discount is negative and shows with its minus. */
		amountCents?: Cents;
		/** Text instead of an amount ("Calculated at checkout"). */
		display?: string;
		/** A line whose amount is 0 reads "Free" unless `display` says otherwise. */
		tone?: "discount" | "muted";
		/** A short second line under the label ("Code SPRING10", "Delivery in 2 days"). */
		note?: string;
	}

	/**
	 * CartSummary: the order rows (items, shipping, discount) and the total, as the server computed them.
	 * It adds nothing up: every amount is shown as given, and the total is the `total` you pass. The children
	 * are the actions below (the checkout button).
	 *
	 *   <CartSummary lines={[{ label: "Items", amountCents: 12900 }, { label: "Shipping", amountCents: 0 }]}
	 *     total={{ amountCents: 12900 }}>
	 *     <Button fullWidth>Checkout</Button>
	 *   </CartSummary>
	 */
	interface Props extends Omit<HTMLAttributes<HTMLElement>, "title" | "children" | "class" | "aria-busy"> {
		/** ISO 4217 code. Default `BRL`. */
		currency?: string;
		/** BCP 47 tag for separators and symbol placement. Default `pt-BR`, or the active locale once `currency` is set. */
		locale?: string;
		lines: SummaryLine[];
		/** The amount due, from the server. */
		total: { label?: string; amountCents: Cents; note?: string };
		/** Heading text. Default "Order summary". */
		title?: string;
		/** Default 2. */
		headingLevel?: HeadingLevel;
		/** The totals are being recomputed (a coupon, a new address): the figures turn secondary and the region is busy. */
		loading?: boolean;
		children?: Snippet;
		class?: string;
	}

	let {
		lines,
		total,
		title,
		headingLevel = 2,
		loading = false,
		currency,
		locale,
		children,
		class: className = "",
		...rest
	}: Props = $props();
	const t = useMessages(commerce);
	const money = useMoney(() => ({ currency, locale }));

	const shown = (line: SummaryLine): string =>
		line.display ?? (Number(line.amountCents ?? 0) === 0 ? t().commerce.free : money(line.amountCents ?? 0));
</script>

<section {...rest} class="ca-cart-summary {className}" aria-busy={loading || undefined} data-loading={loading ? "" : undefined}>
	<svelte:element this={`h${headingLevel}`} class="ca-cart-summary__title">{title ?? t().commerce.summary}</svelte:element>
	<dl class="ca-cart-summary__rows">
		{#each lines as line, i (i)}
			<div class="ca-cart-summary__row" data-tone={line.tone}>
				<dt>
					{line.label}
					{#if line.note}<span class="ca-cart-summary__note">{line.note}</span>{/if}
				</dt>
				<dd>{shown(line)}</dd>
			</div>
		{/each}
		<div class="ca-cart-summary__row ca-cart-summary__row--total">
			<dt>
				{total.label ?? t().commerce.total}
				{#if total.note}<span class="ca-cart-summary__note">{total.note}</span>{/if}
			</dt>
			<dd>{money(total.amountCents)}</dd>
		</div>
	</dl>
	{#if loading}<span class="ca-sr-only">{t().commerce.updating}</span>{/if}
	{#if children}<div class="ca-cart-summary__actions">{@render children()}</div>{/if}
</section>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-cart-summary {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-4);
		padding: var(--ca-space-5);
		border: var(--ca-border-width) solid var(--ca-outline-subtle);
		border-radius: var(--ca-radius-lg);
	}
	.ca-cart-summary__title {
		margin: 0;
		font-size: var(--ca-font-size-h5);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-primary);
	}
	.ca-cart-summary__rows { display: grid; gap: var(--ca-space-2); margin: 0; }
	.ca-cart-summary__row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--ca-space-4);
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.ca-cart-summary__row dt { display: grid; }
	.ca-cart-summary__row dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--ca-text-primary);
		transition: color var(--ca-paint-fast) var(--ca-ease-standard);
	}
	.ca-cart-summary__row[data-tone="discount"] dd { color: var(--ca-semantic-success); }
	.ca-cart-summary__row[data-tone="muted"] dd { color: var(--ca-text-hint); }
	.ca-cart-summary__note { font-size: var(--ca-font-size-caption); color: var(--ca-text-hint); }
	.ca-cart-summary__row--total {
		margin-block-start: var(--ca-space-2);
		padding-block-start: var(--ca-space-3);
		border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
		font-size: var(--ca-font-size-body1);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-primary);
	}
	/* Dimmed by colour, not opacity: the figures keep their contrast while they refresh. */
	.ca-cart-summary[data-loading] dd { color: var(--ca-text-secondary); }
	.ca-cart-summary__actions { display: grid; gap: var(--ca-space-2); }
	@media (prefers-reduced-motion: reduce) {
		.ca-cart-summary__row dd { transition: none; }
	}
}
</style>
