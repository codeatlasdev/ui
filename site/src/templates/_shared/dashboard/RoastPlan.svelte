<script lang="ts">
  // Today's drum: the profile of the batch that is next, and the three batches of the day.
  import { Button, Card, toast } from '@codeatlasdev/ui';
  import { Check } from '@lucide/svelte';
  import CoffeeBag from '../../torra/CoffeeBag.svelte';
  import { BATCH_KG, coffee } from '../../torra/data/coffees';
  import { batches } from '../../torra/data/orders';
  import RoastCurve from './RoastCurve.svelte';

  let done = $state(batches.map((b) => b.done));
  const next = $derived(done.indexOf(false));
  const roasted = $derived(done.filter(Boolean).length * BATCH_KG);
  const current = $derived(coffee(batches[next < 0 ? batches.length - 1 : next].coffee));

  function finish() {
    const i = next;
    done[i] = true;
    toast.success(`${BATCH_KG} kg of ${coffee(batches[i].coffee).name} added to the shelf`, {
      action: { label: 'Undo', onClick: () => (done[i] = false) },
    });
  }
</script>

<Card title="Today's drum" headingLevel={2} gap="md">
  <p class="sum"><strong>{roasted}</strong> of {batches.length * BATCH_KG} kg roasted</p>
  <RoastCurve depth={current.depth} label={current.name} />
  <ul>
    {#each batches as batch, i (batch.at)}
      {@const c = coffee(batch.coffee)}
      <li class={{ done: done[i], next: i === next }}>
        <span class="at">{batch.at}</span>
        <CoffeeBag coffee={c} size="sm" />
        <span class="name">{c.name}<small>{done[i] ? 'On the shelf' : i === next ? 'Next in the drum' : 'Waiting'}</small></span>
        {#if done[i]}<span class="tick"><Check size={18} aria-hidden="true" /></span>{/if}
      </li>
    {/each}
  </ul>
  {#if next >= 0}
    <Button variant="filled" onclick={finish}>Mark the {batches[next].at} batch roasted</Button>
  {:else}
    <p class="sum">Drum is done for today. Clean the chaff tray before you leave.</p>
  {/if}
</Card>

<style>
  .sum { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .sum strong { font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h2); color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: var(--ca-space-3); padding: var(--ca-space-2) 0; border-top: var(--ca-border-width) solid var(--ca-outline-subtle); }
  .at { font-size: var(--ca-font-size-body2); font-variant-numeric: tabular-nums; color: var(--ca-text-secondary); }
  .name { display: flex; flex-direction: column; flex: 1; min-width: 0; font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
  .name small { font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-regular); color: var(--ca-text-secondary); }
  .next .name small { color: var(--ca-brand-text); font-weight: var(--ca-font-weight-semibold); }
  .done .name { color: var(--ca-text-secondary); }
  .tick { display: inline-flex; color: var(--ca-text-secondary); }
</style>
