<script lang="ts">
  import { Avatar, Button, StatusChip, toast } from '@codeatlasdev/ui';
  import { type Cafe } from '../../torra/data/cafes';
  import { type CafeState, daysLate, usualKg } from '../../torra/data/rhythm';
  import { coffee } from '../../torra/data/coffees';
  import { plural, shortDay } from '../../torra/format';
  import Rhythm from './Rhythm.svelte';

  let { cafe, state: status }: { cafe: Cafe; state: CafeState } = $props();

  const first = $derived(cafe.contact.split(' ')[0]);
  const late = $derived(daysLate(cafe));
  const chip = $derived(
    status === 'late' ? { status: 'error' as const, label: `${late} days late` }
    : status === 'new' ? { status: 'info' as const, label: 'New' }
    : { status: 'success' as const, label: 'On rhythm' }
  );
  let reminded = $state(false);

  function remind() {
    reminded = true;
    toast.success(`Reminder queued for ${first}`, {
      description: `Goes to ${cafe.email} at 16:00.`,
      action: { label: 'Undo', onClick: () => (reminded = false) },
    });
  }
</script>

<li>
  <div class="who">
    <Avatar alt={cafe.name} shape="rounded" />
    <div>
      <h2>{cafe.name}</h2>
      <p>{cafe.contact}, {cafe.title.toLowerCase()} · {cafe.area}</p>
    </div>
  </div>
  <div class="usual">
    <p class="kg">{usualKg(cafe)} kg <span>{cafe.every === 7 ? 'weekly' : `every ${cafe.every / 7} weeks`}</span></p>
    <p>{cafe.usual.map(([id]) => coffee(id).name).join(' and ')}</p>
  </div>
  <div class="rhythm">
    <Rhythm {cafe} />
    <p>Last order {shortDay(cafe.lastOrder)}</p>
  </div>
  <div class="state">
    <StatusChip {...chip} />
    {#if status === 'late'}
      <Button variant="outlined" size="sm" onclick={remind} disabled={reminded}>{reminded ? 'Reminder queued' : `Remind ${first}`}</Button>
    {/if}
  </div>
</li>

<style>
  li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ca-space-2) var(--ca-space-4); align-items: center; padding: var(--ca-space-4) var(--ca-space-1); border-bottom: var(--ca-border-width) solid var(--ca-outline-default); }
  .who { display: flex; gap: var(--ca-space-3); align-items: center; min-width: 0; }
  h2, p { margin: 0; }
  h2 { font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-lg); color: var(--ca-text-primary); }
  p { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .kg { font-size: var(--ca-font-size-body2); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  .kg span { font-weight: var(--ca-font-weight-regular); color: var(--ca-text-secondary); }
  .state { display: flex; flex-direction: column; align-items: flex-end; gap: var(--ca-space-2); grid-row: 1; grid-column: 2; }
  .usual, .rhythm { grid-column: 1 / -1; }
  @media (min-width: 1200px) {
    li { grid-template-columns: minmax(0, 5fr) minmax(0, 4fr) minmax(0, 3fr) minmax(0, 2fr); }
    .usual, .rhythm { grid-column: auto; }
    .state { grid-column: 4; }
  }
  li:last-child { border-bottom: none; }
</style>
