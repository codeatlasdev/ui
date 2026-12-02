<script lang="ts">
	import Button from "../Button/Button.svelte";
	import FilterGroup from "../FilterGroup/FilterGroup.svelte";
	import StatusChip from "../StatusChip/StatusChip.svelte";
	import SimpleTable from "../Table/Table.svelte";
	import TableRow from "../Table/TableRow.svelte";
	import AppList from "./AppList.svelte";

	// The list recipe of AGENTS.md (#1632): `AppList` + `SimpleTable responsive="cards"`, a `data-label` on every
	// cell, eight columns, a long customer name, search + a status filter + an action on the toolbar.
	// `labels={false}` leaves the captions to the table (it adds them after hydration); `shortNames` keeps every value on one line.
	// `filter={false}` leaves the search alone on the toolbar (a list with no filters).
	// `wide` adds the deliberately wide element of the mutation: a fixed 600 px custom block.
	let {
		wide = false,
		labels = true,
		shortNames = false,
		filter = true,
	}: { wide?: boolean; labels?: boolean; shortNames?: boolean; filter?: boolean } = $props();

	const tones = { Pago: "success", Aguardando: "warning", Enviado: "info", Falhou: "error", Cancelado: "neutral" } as const;
	type Status = keyof typeof tones;
	const orders = [
		{ id: 1042, customer: "Ana Souza", date: "28/11/2026", total: "R$ 1.240,00", status: "Pago" },
		{ id: 1041, customer: "Bruno Lima", date: "28/11/2026", total: "R$ 389,90", status: "Aguardando" },
		{ id: 1040, customer: "Carla Mendes", date: "27/11/2026", total: "R$ 2.015,50", status: "Enviado" },
		{ id: 1037, customer: "Fernando de Albuquerque Cavalcanti Neto", date: "26/11/2026", total: "R$ 12.980,00", status: "Enviado" },
		{ id: 1036, customer: "Gabriela Nunes", date: "25/11/2026", total: "R$ 215,00", status: "Cancelado" },
		{ id: 1035, customer: "Henrique Duarte", date: "25/11/2026", total: "R$ 98,40", status: "Pago" },
	] satisfies { id: number; customer: string; date: string; total: string; status: Status }[];
	const name = (customer: string) => (shortNames ? customer.split(" ")[0] : customer);
	const options = (Object.keys(tones) as Status[]).map((value) => ({ value, label: value }));
	const L = (label: string) => (labels ? label : undefined);
</script>

<AppList title="Pedidos" description="Todos os pedidos" data={orders} searchKeys={["customer"]} searchPlaceholder="Buscar cliente" ofLabel="de" perPage={20}>
	{#snippet actions()}
		<Button tone="neutral" variant="outlined">Exportar</Button>
	{/snippet}
	{#snippet filters(list)}
		{#if filter}<FilterGroup {options} value={list.filters["status"] ?? "all"} onchange={(v) => list.setFilter("status", v)} />{/if}
	{/snippet}
	{#snippet children(list)}
		<SimpleTable responsive="cards">
			<thead>
				<tr>
					<th scope="col">Pedido</th>
					<th scope="col">Cliente</th>
					<th scope="col">Data</th>
					<th scope="col">Entrega</th>
					<th scope="col">Pagamento</th>
					<th scope="col">Itens</th>
					<th scope="col">Total</th>
					<th scope="col">Status</th>
				</tr>
			</thead>
			<tbody>
				{#each list.rows as o (o.id)}
					<TableRow>
						<td class="primary" data-label={L("Pedido")}>#{o.id}</td>
						<td data-label={L("Cliente")}>{name(o.customer)}</td>
						<td data-label={L("Data")}>{o.date}</td>
						<td data-label={L("Entrega")}>{o.date}</td>
						<td data-label={L("Pagamento")}>Cartão de crédito</td>
						<td data-label={L("Itens")}>3</td>
						<td data-label={L("Total")} class="ca-text-num">{o.total}</td>
						<td data-label={L("Status")} data-cell="multi"><StatusChip status={tones[o.status as Status]} label={o.status} /></td>
					</TableRow>
				{/each}
			</tbody>
		</SimpleTable>
	{/snippet}
</AppList>
{#if wide}<div style="width: 600px; height: 24px; background: #ccd">Wide custom block</div>{/if}
