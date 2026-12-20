<script lang="ts">
	import { Button, StatusChip, TextField } from "@codeatlasdev/ui";
	import { t } from "#lib/orders-messages.ts";

	type Order = {
		id: number;
		customer: string;
		date: string;
		total: string;
		status: "success" | "warning" | "error" | "info";
		label: string;
	};

	const orders: Order[] = [
		{ id: 1042, customer: "Ana Souza", date: "2026-11-28", total: "R$ 1.240,00", status: "success", label: "Paid" },
		{ id: 1041, customer: "Bruno Lima", date: "2026-11-28", total: "R$ 389,90", status: "warning", label: "Awaiting payment" },
		{ id: 1040, customer: "Carla Mendes", date: "2026-11-27", total: "R$ 2.015,50", status: "info", label: "Shipped" },
		{ id: 1039, customer: "Diego Rocha", date: "2026-11-27", total: "R$ 74,00", status: "error", label: "Payment failed" },
		{ id: 1038, customer: "Elisa Prado", date: "2026-11-26", total: "R$ 560,00", status: "success", label: "Paid" },
	];

	let query = $state("");
	const shown = $derived(
		orders.filter((o) => o.customer.toLowerCase().includes(query.toLowerCase()))
	);

	function open(id: number) {
		location.href = `/orders/${id}`;
	}
</script>

<main class="page">
	<h1 class="title">{t.title}</h1>

	<div style="margin-top: 7px">
		<TextField label={t.search} bind:value={query} />
		<Button colour="primary">{t.newOrder}</Button>
	</div>

	<div class="grid">
		<table>
			<thead>
				<tr>
					<th>{t.order}</th>
					<th>{t.customer}</th>
					<th>{t.date}</th>
					<th>{t.total}</th>
					<th>{t.status}</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each shown as o (o.id)}
					<tr>
						<td>#{o.id}</td>
						<td>{o.customer}</td>
						<td>{o.date}</td>
						<td>{o.total}</td>
						<td><StatusChip status={o.status} label={o.label} /></td>
						<td>
							<button class="edit" aria-label="{t.edit} {o.id}" onclick={() => open(o.id)}>
								<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2 12l1-4 7-7 3 3-7 7z" fill="currentColor" /></svg>
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</main>

<style>
	.page {
		padding: 13px;
	}
	.title {
		color: #e5484d;
	}
	.grid {
		width: 640px;
	}
	.edit {
		width: 20px;
		height: 20px;
		outline: none;
	}
</style>
