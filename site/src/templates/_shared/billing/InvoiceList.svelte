<script lang="ts">
  import { Avatar, Button, StatusChip, toast } from '@codeatlasdev/ui';
  import { cafe } from '../../torra/data/cafes';
  import { type Invoice, overdueDays } from '../../torra/data/invoices';
  import { plural, shortDay, usd } from '../../torra/format';

  let { title, list }: { title: string; list: Invoice[] } = $props();

  let reminded = $state<string[]>([]);

  function remind(invoice: Invoice) {
    reminded.push(invoice.no);
    toast.success(`Reminder to ${cafe(invoice.cafe).contact} queued`, {
      description: `Invoice ${invoice.no}, ${usd(invoice.amount)}. Goes out at 16:00.`,
      action: { label: 'Undo', onClick: () => (reminded = reminded.filter((no) => no !== invoice.no)) },
    });
  }

  const chip = (i: Invoice) =>
    i.paid ? { status: 'success' as const, label: `Paid ${shortDay(i.paid)}` }
    : overdueDays(i) ? { status: 'error' as const, label: `${plural(overdueDays(i), 'day')} late` }
    : { status: 'neutral' as const, label: `Due ${shortDay(i.due)}` };
</script>

<section>
  <h2>{title}</h2>
  <ul>
    {#each list as invoice (invoice.no)}
      <li>
        <span class="who">
          <Avatar alt={cafe(invoice.cafe).name} shape="rounded" size="sm" />
          <span>{cafe(invoice.cafe).name}<small>Invoice {invoice.no}, sent {shortDay(invoice.issued)}</small></span>
        </span>
        <span class="amount">{usd(invoice.amount)}</span>
        <span class="state"><StatusChip {...chip(invoice)} /></span>
        <span class="act">
          {#if overdueDays(invoice)}
            {@const done = reminded.includes(invoice.no)}
            <Button variant="outlined" size="sm" onclick={() => remind(invoice)} disabled={done} aria-label="{done ? 'Reminder queued for' : 'Remind'} {cafe(invoice.cafe).name}, invoice {invoice.no}">
              {done ? 'Queued' : 'Remind'}
            </Button>
          {/if}
        </span>
      </li>
    {/each}
  </ul>
</section>

<style>
  h2 { margin: 0 0 var(--ca-space-3); font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h4); color: var(--ca-text-primary); }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ca-space-2) var(--ca-space-4); align-items: center; padding: var(--ca-space-3) var(--ca-space-1); border-bottom: var(--ca-border-width) solid var(--ca-outline-default); }
  .who { display: flex; align-items: center; gap: var(--ca-space-3); min-width: 0; font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  small { display: block; font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-regular); color: var(--ca-text-secondary); }
  .amount { text-align: right; font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-lg); color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  .act { text-align: right; }
  @media (min-width: 900px) {
    li { --torra-amount: 6rem; --torra-state: 9rem; --torra-act: 6rem; grid-template-columns: minmax(0, 1fr) var(--torra-amount) var(--torra-state) var(--torra-act); }
  }
  li:last-child { border-bottom: none; }
</style>
