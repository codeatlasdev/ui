<script lang="ts">
  import {
    SpreadsheetGrid,
    type SpreadsheetChange,
    type SpreadsheetColumn,
    type SpreadsheetRow,
  } from "@codeatlasdev/ui/table";

  let columns = $state<SpreadsheetColumn[]>([
    { id: "size", header: "Size" },
    { id: "price", header: "Price", type: "number" },
  ]);
  let rows = $state<SpreadsheetRow[]>([
    { size: "40 x 30", price: 0.42 },
    { size: "60 x 40", price: 0.58 },
  ]);
  function apply(changes: SpreadsheetChange[]) {
    for (const c of changes) rows[c.row][c.column] = c.value;
  }
</script>

<SpreadsheetGrid
  label="Price table"
  {columns}
  {rows}
  onChange={apply}
  editableHeaders
  addRows
  addColumns
  removable
  reorderable
  rowMarker={{ label: "Highlight", key: "highlight" }}
  onStructureChange={(next) => ({ columns, rows } = next)}
/>
