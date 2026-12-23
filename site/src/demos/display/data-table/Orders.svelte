<script lang="ts">
  import { Badge, Button, Drawer, PropertyList, PropertyRow } from "@codeatlasdev/ui";
  import {
    createCaColumnHelper,
    DataTable,
    DataTableFacetedFilter,
    useTableState,
  } from "@codeatlasdev/ui/table";

  type Order = { id: string; customer: string; status: string; total: number };
  const STATUS = { open: "Open", paid: "Paid", late: "Late" };
  const CUSTOMERS = ["Northwind", "Acme", "Globex", "Initech", "Umbrella"];
  const ALL = $state<Order[]>(
    Array.from({ length: 63 }, (_, i) => ({
      id: String(1000 + i),
      customer: CUSTOMERS[i % 5],
      status: ["open", "paid", "late"][i % 3],
      total: ((i * 37) % 900) + 50,
    })),
  );
  const money = (value: number) => `$${value.toLocaleString("en-US")}.00`;

  // Page, sort, search and filters live in the URL. In SvelteKit pass `adapter: kitUrl`.
  const table = useTableState({ sort: "id", desc: true, pageSize: 10, filters: ["status"] });

  // Stands in for `createQuery(() => ({ ...options(table.input), placeholderData: keepPreviousData }))`.
  function server(input: typeof table.input) {
    const q = input.search?.toLowerCase() ?? "";
    const statuses = input.filters.status;
    const rows = ALL.filter(
      (o) => (!q || `${o.id} ${o.customer}`.toLowerCase().includes(q)) && (!statuses || statuses.includes(o.status)),
    );
    const by = (input.sortBy ?? "id") as keyof Order;
    const sign = input.sortOrder === "asc" ? 1 : -1;
    rows.sort((a, b) => sign * String(a[by]).localeCompare(String(b[by]), "en", { numeric: true }) || a.id.localeCompare(b.id));
    const from = input.page * input.pageSize;
    return {
      items: rows.slice(from, from + input.pageSize),
      total: rows.length,
      sum: rows.reduce((sum, o) => sum + o.total, 0),
    };
  }

  const data = $derived(server(table.input));
  let refetching = $state(false);
  function refetch() {
    refetching = true;
    setTimeout(() => (refetching = false), 1500);
  }

  let selected = $state<string[]>([]);
  let open = $state<Order | null>(null);

  const col = createCaColumnHelper<Order>();
  const columns = $derived(
    col.columns([
      col.accessor("id", { header: "Order", footer: "Total" }),
      col.accessor("customer", { header: "Customer", meta: { mobile: "subtitle" } }),
      col.accessor("status", { header: "Status", cell: (c) => STATUS[c.getValue() as keyof typeof STATUS] }),
      col.accessor("total", { header: "Value", meta: { align: "end" }, cell: (c) => money(c.getValue()), footer: money(data.sum) }),
    ]),
  );
</script>

<div class="wrap">
  <DataTable
    {...table.props}
    {columns}
    data={data.items}
    total={data.total}
    rowId={(o) => o.id}
    rowLabel={(o) => `order ${o.id}`}
    onRowClick={(o) => (open = o)}
    refreshing={refetching}
    bind:selected
    bulkActions={(ids) => [{ label: "Mark as paid", onSelect: () => ids.forEach((id) => (ALL.find((o) => o.id === id)!.status = "paid")) }]}
    sortableHeaders
    searchPlaceholder="Search order or customer…"
  >
    <DataTableFacetedFilter
      title="Status"
      labelMap={STATUS}
      selected={table.filter("status")}
      onSelectionChange={(values) => table.setFilter("status", values)}
      facets={{ open: 21, paid: 21, late: 21 }}
    />
    <Button variant="ghost" tone="neutral" size="sm" onclick={refetch}>Refetch</Button>
  </DataTable>
</div>

<Drawer open={!!open} title={open ? `Order ${open.id}` : ""} onOpenChange={(o) => !o && (open = null)}>
  {#if open}
    <PropertyList label="Details">
      <PropertyRow label="Customer">{#snippet value()}{open?.customer}{/snippet}</PropertyRow>
      <PropertyRow label="Status">{#snippet value()}<Badge subtle>{STATUS[open!.status as keyof typeof STATUS]}</Badge>{/snippet}</PropertyRow>
      <PropertyRow label="Value">{#snippet value()}{money(open!.total)}{/snippet}</PropertyRow>
    </PropertyList>
  {/if}
</Drawer>

<style>
  .wrap { width: 100%; min-width: 0; }
</style>
