<script lang="ts">
  import { Menu } from '@lucide/svelte';
  import AppMenu from './AppMenu.svelte';
  import TitleRow from './TitleRow.svelte';
  import type { WindowProbe } from './plan.js';

  let { probe, maximized = false, onminimize, onmaximize, onclose, oncommand, width = 900 }: {
    probe: WindowProbe;
    maximized?: boolean;
    onminimize?: () => void;
    onmaximize?: () => void;
    onclose?: () => void;
    oncommand?: (id: string) => void;
    width?: number;
  } = $props();
  const commands = [
    { id: 'new', label: 'New window', shortcut: 'Mod+N' },
    { id: 'quit', label: 'Quit', shortcut: 'Mod+Q' },
  ];
</script>

<div style="width:{width}px">
  <TitleRow {probe} {maximized} {onminimize} {onmaximize} {onclose}>
    {#snippet leading()}<button type="button" aria-label="Sidebar" data-testid="lead"><Menu size={16} aria-hidden="true" /></button>{/snippet}
    {#snippet title()}Atlas{/snippet}
    {#snippet trailing()}
      {#if probe.os !== 'macos'}<AppMenu {commands} onselect={(c) => oncommand?.(c.id)} />{/if}
    {/snippet}
  </TitleRow>
  <p style="margin:0" data-testid="below">Page</p>
</div>
