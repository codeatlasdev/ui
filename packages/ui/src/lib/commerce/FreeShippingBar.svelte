<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import ProgressBar from "../components/Progress/ProgressBar.svelte";
	import { commerce } from "../i18n/groups/commerce.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import { announce } from "../utils/announce.js";
	import type { Cents } from "../utils/money.js";
	import { shippingProgress } from "./model.js";
	import { useMoney } from "./money.svelte.js";

	/**
	 * FreeShippingBar: how far the cart is from free shipping, in money ("Add R$ 23,10 more for free shipping")
	 * and as a bar. Amounts are minor units from the server. `remaining` is the server's own figure when it
	 * sends one; without it the bar shows `threshold - subtotal`, for display only. Reaching the threshold is
	 * announced once.
	 *
	 *   <FreeShippingBar subtotal={7690} threshold={10000} />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class"> {
		/** ISO 4217 code. Default `BRL`. */
		currency?: string;
		/** BCP 47 tag for separators and symbol placement. Default `pt-BR`, or the active locale once `currency` is set. */
		locale?: string;
		/** The cart subtotal, minor units. */
		subtotal: Cents;
		/** The amount that unlocks free shipping, minor units. */
		threshold: Cents;
		/** What is missing, when the server says so. Default `threshold - subtotal`. */
		remaining?: Cents;
		class?: string;
	}

	let { subtotal, threshold, remaining, currency, locale, class: className = "", ...rest }: Props = $props();
	const t = useMessages(commerce);
	const money = useMoney(() => ({ currency, locale }));

	const progress = $derived(shippingProgress(subtotal, threshold, remaining));
	const message = $derived(
		progress.reached ? t().commerce.freeShippingReached : t().commerce.freeShippingLeft(money(progress.remaining))
	);

	// The first value is not news; crossing the threshold while the cart changes is.
	let was: boolean | undefined;
	$effect(() => {
		const reached = progress.reached;
		if (was === false && reached) announce(t().commerce.freeShippingReached);
		was = reached;
	});
</script>

<div {...rest} class="ca-free-shipping {className}" data-reached={progress.reached ? "" : undefined}>
	<p class="ca-free-shipping__text">{message}</p>
	<ProgressBar
		size="md"
		value={Math.round(progress.ratio * 100)}
		label={t().commerce.freeShippingLabel}
		aria-valuetext={message}
	/>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-free-shipping { display: grid; gap: var(--ca-space-2); }
	.ca-free-shipping__text {
		margin: 0;
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.ca-free-shipping[data-reached] .ca-free-shipping__text { color: var(--ca-text-primary); font-weight: var(--ca-font-weight-semibold); }
}
</style>
