<script lang="ts">
  // The roastery's week on a timeline, one day at a time.
  import { Avatar, ChipGroup, EmptyState, PageShell, Timeline } from '@codeatlasdev/ui';
  import type { TimelineItem } from '@codeatlasdev/ui';
  import { Banknote, Flame, Package, Store } from '@lucide/svelte';
  import CoffeeBag from '../torra/CoffeeBag.svelte';
  import { events, type EventKind, type RoasteryEvent } from '../torra/data/activity';
  import { cafe } from '../torra/data/cafes';
  import { coffee } from '../torra/data/coffees';
  import { longDay, TODAY } from '../torra/format';

  const KINDS = [
    { value: 'all', label: 'All' }, { value: 'roast', label: 'Roasting' }, { value: 'shipping', label: 'Shipping' },
    { value: 'money', label: 'Money' }, { value: 'cafe', label: 'Cafes' },
  ];
  const ICON = { roast: Flame, shipping: Package, money: Banknote, cafe: Store };

  let kind = $state('all');

  const days = $derived.by(() => {
    const shown = events.filter((e) => kind === 'all' || e.kind === (kind as EventKind));
    return [...new Set(shown.map((e) => e.day))].map((day) => {
      const list = shown.filter((e) => e.day === day);
      return { day, list, items: list.map((e): TimelineItem => ({ label: e.title, date: e.at, icon: ICON[e.kind] })) };
    });
  });
</script>

<PageShell title="Activity" description="What happened at the roastery, the newest first." width="reading">
  <ChipGroup items={KINDS} bind:value={kind} label="Show" hideLabel size="sm" />
  {#each days as group (group.day)}
    <section aria-labelledby="day-{group.day}">
      <h2 id="day-{group.day}">{group.day === TODAY ? `Today, ${longDay(group.day)}` : longDay(group.day)}</h2>
      <Timeline items={group.items} collapsible={false}>
        {#snippet detail(_: TimelineItem, i: number)}{@render about(group.list[i]!)}{/snippet}
      </Timeline>
    </section>
  {:else}
    <EmptyState scene="calendar" title="Nothing of this kind this week" />
  {/each}
</PageShell>

{#snippet about(e: RoasteryEvent)}
  <div class="about">
    {#if e.coffee}<CoffeeBag coffee={coffee(e.coffee)} size="sm" />{:else if e.cafe}<Avatar alt={cafe(e.cafe).name} shape="rounded" size="sm" />{/if}
    <span>{e.detail}</span>
  </div>
{/snippet}

<style>
  .about { display: flex; align-items: center; gap: var(--ca-space-3); color: var(--ca-text-secondary); }
  h2 { position: sticky; top: 0; z-index: var(--ca-z-sticky); margin: 0 0 var(--ca-space-4); padding: var(--ca-space-2) 0; background: var(--ca-surface-base); font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h4); color: var(--ca-text-primary); }
</style>
