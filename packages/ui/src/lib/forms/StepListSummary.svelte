<script lang="ts">
  // The items a `StepList` holds, with Change, Remove and "+ Add another item". Internal.
  import type { Snippet } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stepWizard } from '../i18n/groups/stepWizard.js';
  import { fieldsFor, summarizeItem, type StepListFields } from './step-list-item.js';
  import type { StepListItem } from './step-form.svelte.js';
  const t = useMessages(stepWizard);

  interface Props {
    defs: StepListFields;
    items: readonly StepListItem[];
    problem: { message: string } | null;
    busy: boolean;
    rowExtra?: Snippet<[StepListItem, number]>;
    change: (index: number) => void;
    remove: (index: number) => void;
    startNew: () => void;
  }

  let { defs, items, problem, busy, rowExtra, change, remove, startNew }: Props = $props();

  let head = $state<HTMLElement | null>(null);
  export function focus() {
    head?.focus({ preventScroll: true });
  }
</script>

<p bind:this={head} class="ca-step-list__count" tabindex="-1">{t().stepWizard.items(items.length)}</p>
{#if problem}<p class="ca-step-list__error" role="alert">{problem.message}</p>{/if}
<ul class="ca-step-list__items">
  {#each items as it, i}
    <li class="ca-step-list__item">
      <span class="ca-step-list__item-text">{summarizeItem(it, fieldsFor(defs, it))}</span>
      <button type="button" class="ca-step-list__btn" aria-label={t().stepWizard.changeItem(i + 1)} disabled={busy} onclick={() => change(i)}>{t().stepWizard.change}</button>
      <button type="button" class="ca-step-list__btn ca-step-list__btn--danger" aria-label={t().stepWizard.removeItem(i + 1)} disabled={busy} onclick={() => remove(i)}>×</button>
      {#if rowExtra}<div class="ca-step-list__item-extra">{@render rowExtra(it, i)}</div>{/if}
    </li>
  {/each}
</ul>
<button type="button" class="ca-step-list__btn ca-step-list__btn--add" onclick={startNew}>{t().stepWizard.addAnother}</button>
