<script lang="ts">
  // What a page draws in the shell's bar on a phone: its `barActions`, and the button of an aside kept behind one
  // (`asideStacked="sheet"`). The node moves into the bar and leaves with the page. Internal to PageShell.
  import type { Snippet } from 'svelte';
  import { PanelRight } from '@lucide/svelte';
  import IconButton from '../Button/IconButton.svelte';
  import { intoBar } from '../AppShell/shell-bar.svelte.js';

  let { bar, actions, asideLabel, asideOpen = $bindable() }: {
    bar: HTMLElement;
    actions?: Snippet;
    /** Set while the aside is stacked behind a button: that button's name. */
    asideLabel?: string;
    asideOpen: boolean;
  } = $props();
</script>

<div class="ca-page-shell__bar" {@attach intoBar(bar)}>
  {#if asideLabel}
    <IconButton variant="ghost" aria-label={asideLabel} aria-haspopup="dialog" aria-expanded={asideOpen} onclick={() => (asideOpen = true)}><PanelRight size={20} /></IconButton>
  {/if}
  {@render actions?.()}
</div>
