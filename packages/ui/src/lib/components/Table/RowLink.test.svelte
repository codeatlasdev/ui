<script lang="ts">
  import SimpleTable from './Table.svelte';
  import TableRow from './TableRow.svelte';
  import UserCell from './UserCell.svelte';
  let { onremove }: { onremove: () => void } = $props();
</script>

<SimpleTable>
  <caption class="ca-sr-only">Orders</caption>
  <thead><tr><th>Customer</th><th>Total</th><th>Actions</th></tr></thead>
  <tbody>
    <TableRow href="#order-1042">
      <td class="primary"><UserCell name="Ana Souza" note="#1042" href="#order-1042" /></td>
      <td class="num" data-testid="total">R$ 1.240,00</td>
      <td><button type="button" onclick={onremove}>Remove</button></td>
    </TableRow>
  </tbody>
</SimpleTable>
