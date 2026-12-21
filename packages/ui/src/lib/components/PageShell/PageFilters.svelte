<script lang="ts">
  // PageShell's Filters tool: the button that counts the active filters, and the panel behind it (a popover; a bottom
  // sheet below 900px) with the app's controls and a footer: Clear filters while one is active, then Done.
  // Internal to PageShell; its classes are PageShell's (page-shell.css).
  import type { Snippet } from 'svelte';
  import { ListFilter } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { pageShell } from '../../i18n/groups/pageShell.js';
  import Popover from '../Popover/Popover.svelte';
  import Button from '../Button/Button.svelte';
  const t = useMessages(pageShell);

  let { filters, active, onclear }: { filters: Snippet; active: number; onclear?: () => void } = $props();
  let open = $state(false);
</script>

<Popover bind:open align="end" mobile="sheet" title={t().pageShell.filters}>
  {#snippet triggerChild(props)}
    <Button {...props} variant="ghost" size="sm">
      {#snippet leading()}<ListFilter size={16} />{/snippet}
      {t().pageShell.filters}{#if active}<span class="ca-page-shell__filter-count"><span class="ca-sr-only">{', '}</span>{active}<span class="ca-sr-only">{` ${t().pageShell.active(active)}`}</span></span>{/if}
    </Button>
  {/snippet}
  {#snippet children({ close })}
    {@render filters()}
    <div class="ca-page-shell__filters-foot">
      {#if onclear && active}<Button variant="ghost" size="sm" onclick={onclear}>{t().pageShell.clearFilters}</Button>{/if}
      <Button variant="filled" size="sm" onclick={close}>{t().pageShell.done}</Button>
    </div>
  {/snippet}
</Popover>
