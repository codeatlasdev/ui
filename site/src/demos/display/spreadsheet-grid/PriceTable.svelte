<script lang="ts">
  import { SpreadsheetGrid, type SpreadsheetChange, type SpreadsheetColumn, type SpreadsheetRow } from '@codeatlasdev/ui/table';

  const money = (v: unknown) => (typeof v === 'number' ? v.toFixed(2) : '');
  const columns: SpreadsheetColumn[] = [
    { id: 'item', header: 'Item', readonly: true },
    { id: 'small', header: 'Up to 100', type: 'number', format: money },
    { id: 'medium', header: '101 to 500', type: 'number', format: money },
    { id: 'large', header: 'Over 500', type: 'number', format: money },
  ];

  let rows = $state<SpreadsheetRow[]>([
    { item: 'Label 40 x 30', small: 0.42, medium: 0.37, large: 0.31 },
    { item: 'Label 60 x 40', small: 0.58, medium: 0.51, large: 0.44 },
    { item: 'Ribbon 110 m', small: 6.9, medium: 6.2, large: 5.5 },
    { item: 'Ribbon 300 m', small: 11.4, medium: 10.3, large: 9.4 },
    { item: 'Core 25 mm', small: 0.12, medium: 0.1, large: 0.08 },
  ]);

  function apply(changes: SpreadsheetChange[]) {
    for (const c of changes) rows[c.row][c.column] = c.value;
  }
</script>

<div class="wrap"><SpreadsheetGrid label="Price table" {columns} {rows} onChange={apply} /></div>

<style>
  .wrap { width: 100%; min-width: 0; }
</style>
