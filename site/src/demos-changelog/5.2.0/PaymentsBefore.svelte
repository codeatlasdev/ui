<script lang="ts">
  import { Card, SimpleTable } from '@codeatlasdev/ui';
  import { KIND_NAME, money, PAYMENTS } from './payments';
</script>

<Card title="Payments today">
  <SimpleTable>
    <thead><tr><th>Customer</th><th>Method</th><th>Total</th></tr></thead>
    <tbody>
      {#each PAYMENTS as p (p.id)}<tr><td>{p.who}</td><td>{KIND_NAME[p.kind]}</td><td>{money(p.total)}</td></tr>{/each}
    </tbody>
  </SimpleTable>
</Card>
