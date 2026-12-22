<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import EmptyState from '../EmptyState/EmptyState.svelte';
  import Button from '../Button/Button.svelte';
  import ActiveFilterChips from './ActiveFilterChips.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { filterBar } from '../../i18n/groups/filterBar.js';
  import type { ActiveFilter } from './filters.js';
  const t = useMessages(filterBar);

  /** The empty result of a filtered list: the filters in force and a way out, remove the last one or clear them all. */
  interface Props extends Omit<ComponentProps<typeof EmptyState>, 'filters' | 'onclear' | 'title' | 'description' | 'class' | 'children'> {
    /** The filters in force, each a chip that removes it. Leave it out in an `AppList`: `onclear` alone draws the button. */
    filters?:     ActiveFilter[];
    /** Clears every filter. Without it the "Clear filters" button is left out. */
    onclear?:     () => void;
    title?:       string;
    description?: string;
    class?:       string;
  }
  let { filters, onclear, title, description, class: className = '', ...rest }: Props = $props();
</script>

<EmptyState {...rest} class={className} title={title ?? t().filterBar.emptyTitle} description={description ?? t().filterBar.emptyDescription}>
  {#snippet actions()}
    {#if filters?.length}
      <div class="ca-empty-results">
        <ActiveFilterChips {filters} />
        <div class="ca-empty-results__actions">
          <Button variant="outlined" size="sm" onclick={() => filters[filters.length - 1].onremove()}>{t().filterBar.removeLast}</Button>
          {#if onclear}<Button variant="filled" size="sm" onclick={onclear}>{t().filterBar.clearFilters}</Button>{/if}
        </div>
      </div>
    {:else if !filters && onclear}
      <Button variant="outlined" tone="neutral" size="sm" onclick={onclear}>{t().filterBar.clearFilters}</Button>
    {/if}
  {/snippet}
</EmptyState>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-empty-results {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ca-space-3);
    }
    .ca-empty-results__actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--ca-space-2);
    }
}
</style>
