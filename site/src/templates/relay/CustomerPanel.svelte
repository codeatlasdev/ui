<script lang="ts">
	import { Avatar, CopyText } from "@codeatlasdev/ui";
	import ParcelRoute from "./ParcelRoute.svelte";
	import ProductArt from "./ProductArt.svelte";
	import { customers, total } from "./customers";

	let { name }: { name: string } = $props();
	const person = $derived(customers[name]);
	const order = $derived(person?.orders[0]);
	const lifetime = $derived(person?.orders.reduce((sum, o) => sum + total(o), 0) ?? 0);
</script>

{#if person && order}
	<div class="panel">
		<div class="who">
			<Avatar alt={person.name} size="lg" decorative />
			<h3>{person.name}</h3>
			<p>{person.city} · customer since {person.since}</p>
			<CopyText value={person.email} />
		</div>
		<section aria-label="Order {order.id}">
			<h4>Order {order.id} <span>{order.date}</span></h4>
			<ParcelRoute step={order.step} />
			<p>{order.stepNote}</p>
			<ul>
				{#each order.lines as l (l.name)}
					<li>
						<ProductArt kind={l.kind} />
						<span class="name">{l.name}<small>Qty {l.qty}</small></span>
						<span class="num">${l.qty * l.price}</span>
					</li>
				{/each}
			</ul>
			<p class="row"><span>Shipping</span><span class="num">{order.shipping ? `$${order.shipping}` : "Free"}</span></p>
			<p class="row total"><span>Paid</span><span class="num">${total(order)}</span></p>
		</section>
		<p class="history">
			{person.orders.length === 1 ? "First order." : `${person.orders.length} orders, $${lifetime} in total.`}
		</p>
	</div>
{/if}

<style>
	.panel {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-6);
		padding: var(--ca-space-4);
	}
	.who {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--ca-space-2);
		overflow-wrap: anywhere;
	}
	h3,
	h4,
	p,
	ul {
		margin: 0;
	}
	h3 {
		font-size: var(--ca-font-size-h5);
	}
	h4 {
		display: flex;
		justify-content: space-between;
		font-size: var(--ca-font-size-body1);
	}
	h4 span,
	p,
	small {
		color: var(--ca-text-secondary);
		font-weight: var(--ca-font-weight-regular);
	}
	section {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-3);
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-3);
		padding: var(--ca-space-3) 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
	}
	.name {
		display: flex;
		flex: 1;
		flex-direction: column;
	}
	.num {
		font-variant-numeric: tabular-nums;
	}
	.row {
		display: flex;
		justify-content: space-between;
	}
	.total {
		color: var(--ca-text-primary);
		font-weight: var(--ca-font-weight-bold);
	}

	.name small {
		font-size: var(--ca-font-size-caption);
	}
</style>
