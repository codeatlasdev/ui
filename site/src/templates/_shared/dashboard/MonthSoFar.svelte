<script lang="ts">
  // The month in one large figure and the sentences that go with it.
  import { cafes } from '../../torra/data/cafes';
  import { openInvoices, overdueInvoices, total } from '../../torra/data/invoices';
  import { monthKg, monthSales } from '../../torra/data/sales';
  import { usd } from '../../torra/format';

  let { base }: { base: string } = $props();
</script>

<section aria-labelledby="month-title">
  <h2 id="month-title">December, to the 23rd</h2>
  <p class="big">{usd(monthSales)}</p>
  <p class="line">
    from {monthKg} kg sold to <a href="{base}/users/">{cafes.length} cafes</a>.
    They still owe <a href="{base}/billing/">{usd(total(openInvoices))}</a>, {usd(total(overdueInvoices))} of it past due.
  </p>
</section>

<style>
  section { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ca-space-6); padding: var(--ca-space-5); border-radius: var(--ca-radius-lg); background: var(--ca-surface-sunken); }
  h2 { width: 100%; margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .big { margin: 0; font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-display-2); line-height: var(--ca-line-height-tight); font-variant-numeric: tabular-nums; color: var(--ca-text-primary); }
  .line { flex: 1; --torra-line-min: 16rem; min-width: min(var(--torra-line-min), 100%); margin: 0; font-size: var(--ca-font-size-lg); color: var(--ca-text-secondary); text-wrap: pretty; }
  a { color: var(--ca-brand-text); font-weight: var(--ca-font-weight-semibold); }
</style>
