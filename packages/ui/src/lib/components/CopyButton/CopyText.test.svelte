<script lang="ts">
  import SimpleTable from '../Table/Table.svelte';
  import TableRow from '../Table/TableRow.svelte';
  import CopyText from './CopyText.svelte';
  let { onactivate, oncopy }: { onactivate: () => void; oncopy: (value: string) => void } = $props();
</script>

<SimpleTable>
  <caption class="ca-sr-only">Links</caption>
  <thead><tr><th>Link</th></tr></thead>
  <tbody>
    <TableRow {onactivate}>
      <td><CopyText value="https://atla.bio/jeane-cardeno-reflexao" display="atla.bio/jeane-cardeno-reflexao" {oncopy} /></td>
    </TableRow>
  </tbody>
</SimpleTable>
