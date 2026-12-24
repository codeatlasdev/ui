<script lang="ts">
  // The three things only a person can do today, each a link to where it is done.
  import { ArrowRight } from '@lucide/svelte';
  import CoffeeBag from '../../torra/CoffeeBag.svelte';
  import { cafe } from '../../torra/data/cafes';
  import { daysLate, dueOn, usualKg } from '../../torra/data/rhythm';
  import { BATCH_KG, coffee } from '../../torra/data/coffees';
  import { orderedKg, orderKg, orders } from '../../torra/data/orders';
  import { shortDay } from '../../torra/format';

  let { base, products }: { base: string; products: boolean } = $props();

  const huila = coffee('huila');
  const today = orders[0];
  const fern = cafe('fern');
  const tasks = $derived([
    {
      id: 'roast', when: 'Before 12:00', tone: 'cat-5',
      title: `Roast ${BATCH_KG} kg of ${huila.name}`,
      text: `${orderedKg('huila')} kg are ordered for Thursday and only ${huila.stock} kg are on the shelf.`,
      action: products ? 'See the coffees' : 'See what grows',
      href: `${base}/${products ? 'products' : 'reports'}/`,
    },
    {
      id: 'ship', when: 'Courier 14:00', tone: 'brand',
      title: `Ship order ${today.no} to ${cafe(today.cafe).name}`,
      text: `${orderKg(today)} kg: ${today.lines.map(([id, kg]) => `${kg} kg ${coffee(id).name}`).join(' and ')}. Priya is packing.`,
      action: 'Follow the packing', href: `${base}/activity/`,
    },
    {
      id: 'call', when: `Due ${shortDay(dueOn(fern))}`, tone: 'warning',
      title: `Call ${fern.contact.split(' ')[0]} at ${fern.name}`,
      text: `Their usual ${usualKg(fern)} kg did not come. Last order was ${shortDay(fern.lastOrder)}.`,
      action: 'See their last 8 weeks', href: `${base}/users/`,
    },
  ]);
</script>

<section aria-labelledby="needs-title">
  <h2 id="needs-title">Needs you today</h2>
  <ol>
    {#each tasks as task (task.id)}
      <li>
        <a href={task.href}>
          <span class="art">
            {#if task.id === 'roast'}
              <CoffeeBag coffee={huila} size="sm" />
            {:else}
              <span class="num" data-kind={task.id}>{task.id === 'ship' ? orderKg(today) : daysLate(fern)}<small>{task.id === 'ship' ? 'kg' : 'days'}</small></span>
            {/if}
          </span>
          <span class="body">
            <span class="when">{task.when}</span>
            <span class="title">{task.title}</span>
            <span class="text">{task.text}</span>
            <span class="action">{task.action} <ArrowRight size={14} aria-hidden="true" /></span>
          </span>
        </a>
      </li>
    {/each}
  </ol>
</section>

<style>
  section { --torra-art: 3.5rem; }
  h2 { margin: 0 0 var(--ca-space-3); font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h4); color: var(--ca-text-primary); }
  ol { list-style: none; margin: 0; padding: 0; }
  li { border-bottom: var(--ca-border-width) solid var(--ca-outline-default); }
  a { display: flex; gap: var(--ca-space-4); padding: var(--ca-space-4) var(--ca-space-2); color: inherit; text-decoration: none; }
  a:hover { background: var(--ca-action-hover); }
  .art { display: flex; justify-content: center; width: var(--torra-art); flex-shrink: 0; }
  .num { display: flex; flex-direction: column; align-items: center; font-weight: var(--ca-font-weight-bold); font-size: var(--ca-font-size-h2); line-height: var(--ca-line-height-tight); font-variant-numeric: tabular-nums; color: var(--ca-brand-text); }
  .num[data-kind='call'] { color: var(--ca-semantic-warning-text, var(--ca-text-primary)); }
  .num small { font-family: var(--ca-font-sans); font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .body { display: flex; flex-direction: column; gap: var(--ca-space-1); min-width: 0; }
  .when { font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-secondary); }
  .title { font-size: var(--ca-font-size-lg); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .text { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); text-wrap: pretty; }
  .action { display: inline-flex; align-items: center; gap: var(--ca-space-1); font-size: var(--ca-font-size-body2); font-weight: var(--ca-font-weight-semibold); color: var(--ca-brand-text); }
  li:last-child { border-bottom: none; }
</style>
