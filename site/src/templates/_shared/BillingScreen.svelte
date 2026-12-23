<script lang="ts">
  // Money the cafes owe: how much, how old, and a reminder where it is late.
  import { PageShell } from '@codeatlasdev/ui';
  import { invoices, openInvoices, overdueInvoices, total } from '../torra/data/invoices';
  import { plural, usd } from '../torra/format';
  import Aging from './billing/Aging.svelte';
  import InvoiceList from './billing/InvoiceList.svelte';

  const paid = invoices.filter((i) => i.paid);
</script>

<PageShell title="Money in" description="Cafes pay 14 days after the beans ship." layout="dashboard">
  <Aging />
  <InvoiceList title="Waiting to be paid: {plural(openInvoices.length, 'invoice')}" list={openInvoices} />
  <InvoiceList title="Paid this month: {usd(total(paid))}" list={paid} />
  <p>{plural(overdueInvoices.length, 'invoice is', 'invoices are')} past due. Torra never sends a reminder on its own.</p>
</PageShell>

<style>
  p { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
