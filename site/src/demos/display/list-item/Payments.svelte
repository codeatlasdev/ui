<script lang="ts">
  import { Badge, Button, ListGroup, ListItem, PulseDot } from "@codeatlasdev/ui";
  const payments = [
    { id: 1, payee: "Northwind Traders", note: "Invoice 2031", amount: "$1,240.00", state: "Paid", late: false },
    { id: 2, payee: "A supplier with a very long registered company name", note: "Invoice 2032", amount: "$86.50", state: "Late", late: true },
  ];
  let open = $state(1);
</script>

<div class="wrap">
  <ListGroup label="Recent payments" variant="inset">
    {#each payments as p (p.id)}
      <ListItem title={p.payee} description={p.note} meta={["Transfer", "May 2"]} value={p.amount}
        tone={p.late ? "error" : undefined} current={open === p.id} onclick={() => (open = p.id)}>
        {#snippet leading()}<PulseDot status={p.late ? "error" : "success"} pulse={false} decorative />{/snippet}
        {#snippet badge()}<Badge subtle>{p.state}</Badge>{/snippet}
        {#snippet actions()}<Button size="sm" variant="ghost">Receipt</Button>{/snippet}
      </ListItem>
    {/each}
    <ListItem title="Proposal 88" description="Expires tomorrow" tone="warning" onclick={() => (open = 3)} />
    <ListItem title="Loading" skeleton />
  </ListGroup>
</div>

<style>
  .wrap { width: 100%; min-width: 0; }
</style>
