<script lang="ts">
  import { SimpleTable, Card, StatusChip } from '@codeatlasdev/ui';

  const rows = [
    { name: 'Priya Raman', total: '$89.00', status: 'success' as const, label: 'Paid' },
    { name: 'Marcus Bell', total: '$145.00', status: 'warning' as const, label: 'Due' },
    { name: 'Inês Duarte', total: '$212.50', status: 'error' as const, label: 'Overdue' },
  ];
</script>

<Card flush full>
  <SimpleTable>
    <thead>
      <tr><th>Customer</th><th>Status</th><th class="num">Total</th></tr>
    </thead>
    <tbody>
      {#each rows as r (r.name)}
        <tr>
          <td class="primary">{r.name}</td>
          <td><StatusChip status={r.status} label={r.label} role="none" /></td>
          <td class="num">{r.total}</td>
        </tr>
      {/each}
    </tbody>
  </SimpleTable>
</Card>

<style>
  .num { text-align: end; font-variant-numeric: tabular-nums; }
</style>
