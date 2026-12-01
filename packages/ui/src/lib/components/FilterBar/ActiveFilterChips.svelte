<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import Chip from '../Chip/Chip.svelte';
  import Button from '../Button/Button.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { filterBar } from '../../i18n/groups/filterBar.js';
  import type { ActiveFilter } from './filters.js';
  const t = useMessages(filterBar);

  /** The filters in force as removable chips, with "Clear all". Renders nothing while none is set. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-label'> {
    /** One chip each; `activeFilters()` builds them from a spec list. */
    filters:  ActiveFilter[];
    /** Adds the "Clear all" button. */
    onclear?: () => void;
    class?:   string;
  }
  let { filters, onclear, class: className = '', ...rest }: Props = $props();
</script>

{#if filters.length}
  <div {...rest} class="ca-filter-chips {className}" role="group" aria-label={t().filterBar.active}>
    {#each filters as f (f.id)}<Chip size="sm" label={f.label} deletable ondelete={f.onremove} />{/each}
    {#if onclear}<Button variant="ghost" size="sm" onclick={onclear}>{t().filterBar.clearAll}</Button>{/if}
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-filter-chips {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2);
    }
}
</style>
