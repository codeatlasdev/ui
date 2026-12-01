<script lang="ts">
	import { untrack } from "svelte";
	import CartSummary from "./CartSummary.svelte";
	import FreeShippingBar from "./FreeShippingBar.svelte";
	import PriceTiers from "./PriceTiers.svelte";
	import ProductCard from "./ProductCard.svelte";
	import QtyStepper from "./QtyStepper.svelte";

	let {
		qty = 1,
		min = 1,
		multiple = 1,
		max,
		subtotal = 7690,
		onadd,
		onchange,
	}: {
		qty?: number;
		min?: number;
		multiple?: number;
		max?: number;
		subtotal?: number;
		onadd?: () => void;
		onchange?: (v: number) => void;
	} = $props();
	let value = $state(untrack(() => qty));
	let sub = $state(untrack(() => subtotal));
	const tiers = [
		{ from: 1, priceCents: 1000 },
		{ from: 10, priceCents: 900 },
		{ from: 50, priceCents: 800 },
	];
</script>

<QtyStepper bind:value {min} {max} {multiple} label="Boxes" {onchange} />
<output data-testid="value">{value}</output>
<PriceTiers {tiers} qty={value} unit="box" />
<FreeShippingBar subtotal={sub} threshold={10000} />
<button type="button" onclick={() => (sub = 10000)}>Reach</button>
<CartSummary
	lines={[
		{ label: "Items", amountCents: 12900 },
		{ label: "Shipping", amountCents: 0 },
		{ label: "Coupon", amountCents: -1000, tone: "discount", note: "SPRING10" },
		{ label: "Tax", display: "At checkout" },
	]}
	total={{ amountCents: 11900 }}
>
	<button type="button">Checkout</button>
</CartSummary>
<ProductCard
	title="Oak table"
	href="/p/oak"
	image={{ src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=", width: 4, height: 3 }}
	priceCents={129900}
	compareAtCents={159900}
	badge="-19%"
	{onadd}
/>
