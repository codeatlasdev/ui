<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { commerce } from "../i18n/groups/commerce.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import { currentTier, type PriceTier, tierRanges } from "./model.js";
	import { useMoney } from "./money.svelte.js";

	/**
	 * PriceTiers: the price steps by quantity ("1 to 9: R$ 10,00, 10 to 49: R$ 9,00, 50 or more: R$ 8,00"), with
	 * the step the current quantity falls in marked. The prices are the server's: nothing is multiplied or
	 * discounted here, the block only formats what it is given and says which row is the current one.
	 *
	 *   <PriceTiers tiers={[{ from: 1, priceCents: 1000 }, { from: 10, priceCents: 900 }]} qty={qty} unit="box" />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLUListElement>, "class" | "aria-label"> {
		/** ISO 4217 code. Default `BRL`. */
		currency?: string;
		/** BCP 47 tag for separators and symbol placement. Default `pt-BR`, or the active locale once `currency` is set. */
		locale?: string;
		/** Steps in minor units, in any order. `from` is the first quantity of the step. */
		tiers: PriceTier[];
		/** The quantity to highlight a step for. Unset marks none. */
		qty?: number;
		/** What one price is for, shown after it ("per box"). */
		unit?: string;
		/** Names the list for assistive tech. Default "Price by quantity". */
		label?: string;
		class?: string;
	}

	let { tiers, qty, unit, label, currency, locale, class: className = "", ...rest }: Props = $props();
	const t = useMessages(commerce);
	const money = useMoney(() => ({ currency, locale }));

	const rows = $derived.by(() => {
		const ranges = tierRanges(tiers);
		return [...tiers].sort((a, b) => a.from - b.from).map((tier, i) => ({ tier, range: ranges[i] }));
	});
	const current = $derived(qty === undefined ? -1 : currentTier(tiers, qty));
	const currentFrom = $derived(current < 0 ? undefined : tiers[current].from);
</script>

<ul {...rest} class="ca-price-tiers {className}" aria-label={label ?? t().commerce.tiersLabel}>
	{#each rows as { tier, range } (tier.from)}
		{@const isCurrent = tier.from === currentFrom}
		<li class="ca-price-tiers__row" data-current={isCurrent ? "" : undefined} aria-current={isCurrent ? "true" : undefined}>
			<span class="ca-price-tiers__range">
				{range.to === undefined
					? t().commerce.tierFrom(String(range.from))
					: range.to === range.from
						? String(range.from)
						: t().commerce.tierRange(String(range.from), String(range.to))}
				{#if isCurrent}<span class="ca-sr-only"> ({t().commerce.tierCurrent})</span>{/if}
			</span>
			<span class="ca-price-tiers__price">
				{money(tier.priceCents)}{#if unit}{" "}<span class="ca-price-tiers__unit">{t().commerce.perUnit(unit)}</span>{/if}
			</span>
		</li>
	{/each}
</ul>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-price-tiers {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
		border: var(--ca-border-width) solid var(--ca-outline-subtle);
		border-radius: var(--ca-radius-md);
		overflow: hidden;
	}
	.ca-price-tiers__row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--ca-space-4);
		padding: var(--ca-space-2) var(--ca-space-3);
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.ca-price-tiers__row + .ca-price-tiers__row { border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle); }
	.ca-price-tiers__row[data-current] {
		background: var(--ca-action-selected);
		color: var(--ca-text-primary);
		font-weight: var(--ca-font-weight-semibold);
		box-shadow: inset calc(var(--ca-border-width-strong) * 1.5) 0 0 var(--ca-brand-fill);
	}
	.ca-price-tiers__price { font-variant-numeric: tabular-nums; white-space: nowrap; }
	.ca-price-tiers__unit { font-weight: var(--ca-font-weight-regular, 400); color: var(--ca-text-hint); }
}
</style>
