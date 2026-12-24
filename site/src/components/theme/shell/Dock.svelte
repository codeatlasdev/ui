<script lang="ts">
  // The phone's controls, at thumb height over the preview.
  import type { Editor } from '../studio-editor.svelte';
  import SurpriseRow from './SurpriseRow.svelte';
  import { type ToolId, TOOLS } from './tools';
  import ToolStrip from './ToolStrip.svelte';

  interface Props {
    editor: Editor;
    open: ToolId | null;
    onopen: (tool: ToolId) => void;
  }
  let { editor, open, onopen }: Props = $props();
</script>

<!-- Out of sight under a sheet: the sheet is modal, so a button showing above it could not be pressed. -->
<div class="ts-dock" data-covered={open ? '' : undefined} role="toolbar" aria-label="Theme controls">
  <SurpriseRow {editor} onthemes={() => onopen('themes')} />
  <ToolStrip tools={TOOLS.slice(1)} active={open} onpick={onopen} sheet />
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
  @media (min-width: 900px) {
    .ts-dock { display: none; }
  }
</style>
