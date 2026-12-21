<script lang="ts">
  import { ChevronDown } from '@lucide/svelte';
  import { documentTabs } from '../../i18n/groups/documentTabs.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import IconButton from '../Button/IconButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import type { DocumentTab } from './document-tabs.js';

  // `DocumentTabs overflow="menu"`: every open tab, for the ones scrolled out of view.
  let { tabs, onselect }: { tabs: DocumentTab[]; onselect: (id: string) => void } = $props();
  const t = useMessages(documentTabs);
</script>

<div class="ca-doctabs__menu">
  <DropdownMenu align="end">
    {#snippet triggerChild(props)}
      <IconButton variant="ghost" size="sm" aria-label={t().documentTabs.allTabs} {...props}><ChevronDown size={16} /></IconButton>
    {/snippet}
    {#each tabs as tab (tab.id)}
      <DropdownMenuItem onclick={() => onselect(tab.id)}>{tab.label}</DropdownMenuItem>
    {/each}
  </DropdownMenu>
</div>
