<script lang="ts">
  // The phone's controls, at thumb height over the preview.
  import { IconButton } from '@codeatlasdev/ui';
  import { SlidersHorizontal } from '@lucide/svelte';
  import type { Editor } from '../studio-editor.svelte';
  import SurpriseRow from './SurpriseRow.svelte';
  import { type ToolId, TOOLS } from './tools';
  import ToolStrip from './ToolStrip.svelte';

  interface Props {
    editor: Editor;
    open: ToolId | null;
    onopen: (tool: ToolId) => void;
    /** Bindable. One row, so the preview is in sight: after Surprise me, while scrolling, on a short screen. */
    folded?: boolean;
  }
  let { editor, open, onopen, folded = $bindable(false) }: Props = $props();
</script>

<!-- Out of sight under a sheet: the sheet is modal, so a button showing above it could not be pressed. -->
<div class="ts-dock" data-covered={open ? '' : undefined} data-folded={folded ? '' : undefined} role="toolbar" aria-label="Theme controls">
  <div class="ts-dock__row">
    <SurpriseRow {editor} onthemes={() => onopen('themes')} onsurprise={() => (folded = true)} {folded} />
    {#if folded}
      <IconButton aria-label="All controls" variant="ghost" onclick={() => (folded = false)}>
        <SlidersHorizontal size={18} />
      </IconButton>
    {/if}
  </div>
  {#if !folded}<ToolStrip tools={TOOLS.slice(1)} active={open} onpick={onopen} sheet />{/if}
</div>

<style>
  .ts-dock {
    position: absolute;
    inset-inline: var(--ca-space-2);
    inset-block-end: calc(var(--ca-space-2) + var(--ca-safe-bottom));
    z-index: var(--ca-z-sticky);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--ca-space-1);
    container: ts-dock / inline-size;
    padding: var(--ca-space-2);
    border-radius: var(--ca-radius-xl);
    background: var(--ca-surface-overlay);
    box-shadow: var(--ca-shadow-lg);
  }
  .ts-dock[data-covered] { visibility: hidden; }
  .ts-dock__row { display: flex; align-items: center; gap: var(--ca-space-1); min-width: 0; }
  .ts-dock__row > :global(:first-child) { flex: 1; }
  @media (min-width: 900px) {
    .ts-dock { display: none; }
  }
</style>
