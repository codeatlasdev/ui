<script lang="ts">
  import { DataTable, createCaColumnHelper, type DataTableCellEdit } from '@codeatlasdev/ui/table';

  interface Part {
    sku: string;
    name: string;
    stock: number;
  }

  let parts = $state<Part[]>(
    Array.from({ length: 5000 }, (_, i) => ({
      sku: `P-${String(i + 1).padStart(4, '0')}`,
      name: `Part ${i + 1}`,
      stock: (i * 7) % 90,
    }))
  );

  const col = createCaColumnHelper<Part>();
  const columns = col.columns([
    col.accessor('sku', { header: 'SKU', meta: { label: 'SKU' } }),
    col.accessor('name', { header: 'Name', meta: { label: 'Name', editable: 'text' } }),
    col.accessor('stock', { header: 'Stock', meta: { label: 'Stock', editable: 'number' } }),
  ]);

  function edit(e: DataTableCellEdit<Part>) {
    if (e.column === 'name' && e.value === '') return 'A name is required';
    parts = parts.map((p) => (p.sku === e.rowId ? { ...p, [e.column]: e.value } : p));
  }
</script>

<div class="wrap">
  <DataTable {columns} data={parts} rowId={(p) => p.sku} virtualize maxHeight="22rem" onCellEdit={edit} searchPlaceholder="Search 5,000 parts" />
</div>

<style>
  .wrap { width: 100%; min-width: 0; }
</style>
