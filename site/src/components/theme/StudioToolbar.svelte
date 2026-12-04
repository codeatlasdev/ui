<script lang="ts">
  // Phone: row 1 is the two panels (Controls, Code); row 2 is Surprise me, history and the site switch, next to the
  // button that changes the site (#1783). Every button takes its label's width: equal columns squeezed
  // "Surprise me" past its border. Desktop: the panels are columns, so only row 2 shows.
  import { Button, IconButton, Switch } from '@codeatlasdev/ui';
  import { Dices, Redo2, RotateCcw, SlidersHorizontal, Undo2 } from '@lucide/svelte';
  import type { SiteApply } from './site-apply.svelte';

  interface Props {
    site: SiteApply;
    canUndo: boolean;
    canRedo: boolean;
    onundo: () => void;
    onredo: () => void;
    onreset: () => void;
    onsurprise: () => void;
    oncontrols: () => void;
    oncode: () => void;
  }
  let { site, canUndo, canRedo, onundo, onredo, onreset, onsurprise, oncontrols, oncode }: Props = $props();
</script>

<div class="ts-toolbar" role="toolbar" aria-label="Theme Studio actions">
  <div class="ts-toolbar__panels">
    <Button variant="outlined" size="sm" onclick={oncontrols}>
      {#snippet leading()}<SlidersHorizontal size={16} />{/snippet}
      Controls
    </Button>
    <Button variant="filled" size="sm" onclick={oncode}>Code</Button>
  </div>
  <div class="ts-toolbar__row">
    <Button variant="outlined" size="sm" onclick={onsurprise}>
      {#snippet leading()}<Dices size={16} />{/snippet}
      Surprise me
    </Button>
    <div class="ts-toolbar__history">
      <IconButton aria-label="Undo" variant="ghost" size="sm" disabled={!canUndo} onclick={onundo}><Undo2 size={16} /></IconButton>
      <IconButton aria-label="Redo" variant="ghost" size="sm" disabled={!canRedo} onclick={onredo}><Redo2 size={16} /></IconButton>
      <IconButton aria-label="Reset the theme" variant="ghost" size="sm" onclick={onreset}><RotateCcw size={16} /></IconButton>
    </div>
    <span class="ts-toolbar__site">
      <Switch checked={site.on} label="Apply to site" onchange={(on) => site.toggle(on)} />
    </span>
  </div>
</div>

<style>
  .ts-toolbar {
    display: grid;
    gap: var(--ca-space-2);
    padding: var(--ca-space-3) var(--ca-space-4);
    border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle);
  }
  .ts-toolbar__panels { display: flex; gap: var(--ca-space-2); }
  .ts-toolbar__panels :global(.ca-btn) { flex: 1 1 0; min-inline-size: max-content; justify-content: center; }
  .ts-toolbar__row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-2); }
  .ts-toolbar__history { display: flex; gap: var(--ca-space-1); }
  /* At the end of the row; when Surprise me and history fill it, a row of its own, never a squeezed label. */
  .ts-toolbar__site { margin-inline-start: auto; white-space: nowrap; }
  @media (min-width: 900px) {
    .ts-toolbar { padding-block: var(--ca-space-2); }
    .ts-toolbar__panels, .ts-toolbar__site { display: none; }
  }
</style>
