<script lang="ts">
  // What is owed as one bar, cut by how late each part is.
  import { openInvoices, overdueDays, total } from '../../torra/data/invoices';
  import { daysBetween, TODAY, usd } from '../../torra/format';

  const parts = [
    { id: 'over', label: 'Past due', amount: total(openInvoices.filter((i) => overdueDays(i) > 0)) },
    { id: 'week', label: 'Due within 7 days', amount: total(openInvoices.filter((i) => !overdueDays(i) && daysBetween(TODAY, i.due) <= 7)) },
    { id: 'later', label: 'Due later', amount: total(openInvoices.filter((i) => daysBetween(TODAY, i.due) > 7)) },
  ];
  const owed = total(openInvoices);
</script>

<section aria-label="Owed by age">
  <p class="big">{usd(owed)} <span>owed to Torra</span></p>
  <div class="bar" aria-hidden="true">
    {#each parts as p (p.id)}<i class={p.id} style:--_age-amount={p.amount}></i>{/each}
  </div>
  <dl>
    {#each parts as p (p.id)}
      <div><dt><i class={p.id}></i>{p.label}</dt><dd>{usd(p.amount)}</dd></div>
    {/each}
  </dl>
</section>

<style>
  section { --torra-age-h: 1.5rem; --torra-key: 0.75rem; display: flex; flex-direction: column; gap: var(--ca-space-3); }
  .big { margin: 0; font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-display-2); line-height: var(--ca-line-height-tight); color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  .big span { font-family: var(--ca-font-sans); font-size: var(--ca-font-size-lg); color: var(--ca-text-secondary); }
  .bar { display: flex; gap: var(--ca-space-0-5); height: var(--torra-age-h); }
  .bar i { flex: var(--_age-amount) 1 0; }
  dl { display: flex; flex-wrap: wrap; gap: var(--ca-space-2) var(--ca-space-8); margin: 0; }
  dl div { display: flex; flex-direction: column; }
  dt { display: flex; align-items: center; gap: var(--ca-space-2); font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  dt i { width: var(--torra-key); height: var(--torra-key); }
  dd { margin: 0; font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h4); color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  .over { background: var(--ca-brand-main); }
  .week { background: var(--ca-text-primary); }
  .later { background: var(--ca-outline-default); }
</style>
