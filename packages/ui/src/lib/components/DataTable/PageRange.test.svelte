<script lang="ts">
  import DataTable from './DataTable.svelte';
  import { useTableState } from './table-state.svelte.js';
  let { total }: { total: number } = $props();
  const table = useTableState();
  const data = $derived(
    Array.from({ length: Math.max(0, Math.min(20, total - table.input.page * 20)) }, (_, i) => ({ name: `R${i}` }))
  );
</script>

<DataTable {...table.props} columns={[{ accessorKey: 'name', header: 'Name' }]} {data} {total} />
