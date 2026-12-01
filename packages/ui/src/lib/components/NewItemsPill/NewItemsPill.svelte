<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { ArrowUp } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { feedList } from '../../i18n/groups/feedList.js';
  const t = useMessages(feedList);

  /**
   * NewItemsPill: "N new items", a button that brings buffered items in. Renders nothing at 0. `FeedList` uses it;
   * use it on its own over any list that holds back arrivals while the reader is scrolled.
   */
  interface Props extends Omit<HTMLButtonAttributes, 'onclick' | 'class' | 'type'> {
    /** How many items wait. */
    count: number;
    /** Above this the pill reads `99+` (its name keeps the same cap). @default 99 */
    max?: number;
    onclick?: () => void;
    class?: string;
  }
  let { count, max = 99, onclick, class: className = '', ...rest }: Props = $props();
  const shown = $derived(count > max ? `${max}+` : String(count));
</script>

{#if count > 0}
  <button {...rest} type="button" class="ca-new-items {className}" {onclick}>
    <ArrowUp size={14} stroke-width={2} aria-hidden="true" />
    {t().feedList.newItems(shown, count)}
  </button>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-new-items {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1);
      padding: var(--ca-space-1-5) var(--ca-space-3);
      border: none;
      border-radius: var(--ca-radius-pill);
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      box-shadow: var(--ca-shadow-md);
    }

    @media (pointer: coarse) {
      .ca-new-items { min-height: var(--ca-touch-target); }
    }
}
</style>
