<script lang="ts">
  // Undo, the name of the theme (swipe it or use the arrows to walk the looks) and Surprise me.
  import { announce, Button, IconButton } from '@codeatlasdev/ui';
  import { ChevronLeft, ChevronRight, Dices, Redo2, Undo2 } from '@lucide/svelte';
  import type { Editor } from '../studio-editor.svelte';
  import { stepLook, themeName } from '../studio-name';

  interface Props {
    editor: Editor;
    /** The name was pressed: show all themes. */
    onthemes: () => void;
    /** Surprise me was pressed. */
    onsurprise?: () => void;
    /** One row: the name and the main button, without undo and redo. */
    folded?: boolean;
  }
  let { editor, onthemes, onsurprise, folded = false }: Props = $props();

  const name = $derived(themeName(editor.theme));
  const SWIPE = 32;
  let from: number | null = null;
  let swiped = false;

  function go(next: () => void) {
    next();
    announce(`Theme: ${themeName(editor.theme)}`, 'polite');
  }
  const step = (dir: 1 | -1) => go(() => editor.replace(stepLook(editor.theme, dir)));

  function onpointerup(e: PointerEvent) {
    const dx = from === null ? 0 : e.clientX - from;
    from = null;
    swiped = Math.abs(dx) > SWIPE;
    if (swiped) step(dx < 0 ? 1 : -1);
  }
</script>

<div class="ts-surprise">
  <div class={['ts-surprise__row', { 'ts-surprise__row--folded': folded }]}>
    <div class="ts-name">
      {#if !folded}
        <IconButton aria-label="Previous look" variant="ghost" size="sm" tone="neutral" onclick={() => step(-1)}>
          <ChevronLeft size={16} />
        </IconButton>
      {/if}
      <button
        type="button"
        class="ts-name__button"
        aria-label="{name}: show all themes"
        onpointerdown={(e) => { from = e.clientX; swiped = false; }}
        {onpointerup}
        onpointercancel={() => (from = null)}
        onclick={() => { if (!swiped) onthemes(); swiped = false; }}
      >
        {#key name}<span class="ts-name__text">{name}</span>{/key}
      </button>
      {#if !folded}
        <IconButton aria-label="Next look" variant="ghost" size="sm" tone="neutral" onclick={() => step(1)}>
          <ChevronRight size={16} />
        </IconButton>
      {/if}
    </div>
    <div class="ts-actions">
      {#if !folded}
        <IconButton aria-label="Undo" variant="ghost" disabled={!editor.canUndo} onclick={editor.undo}>
          <Undo2 size={18} />
        </IconButton>
        <IconButton aria-label="Redo" variant="ghost" disabled={!editor.canRedo} onclick={editor.redo}>
          <Redo2 size={18} />
        </IconButton>
      {/if}
      <span class="ts-actions__main">
        <Button fullWidth onclick={() => { go(editor.surprise); onsurprise?.(); }}>
          {#snippet leading()}<Dices size={18} />{/snippet}
          Surprise me
        </Button>
      </span>
    </div>
  </div>
</div>

<style>
  .ts-surprise { container-type: inline-size; min-width: 0; }
  /* The name on its own line, whole; wide enough, one line holds both. */
  .ts-surprise__row { display: grid; gap: var(--ca-space-1); min-width: 0; }
  .ts-name { display: flex; align-items: center; min-width: 0; }
  .ts-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-1); min-width: 0; }
  .ts-actions__main { flex: 1 0 auto; }
  @container (min-width: 32rem) {
    .ts-surprise__row { grid-template-columns: minmax(0, 1fr) auto; }
    .ts-actions__main { flex: none; }
  }
  /* Large text: undo and redo stay beside the main button. */
  @container (max-width: 18rem) {
    .ts-actions { flex-wrap: nowrap; }
    .ts-actions__main { flex: 1 1 0; min-width: 0; }
    .ts-actions__main :global(.ca-btn) { padding-inline: var(--ca-space-2); }
    .ts-actions__main :global(svg) { display: none; }
  }
  .ts-surprise__row--folded { grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
  .ts-surprise__row--folded .ts-actions__main { flex: none; }
  .ts-name__button {
    flex: 1;
    min-width: 0;
    min-block-size: var(--ca-touch-target);
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ca-text-primary);
    font: inherit;
    font-family: var(--ca-font-display);
    font-weight: var(--ca-font-weight-semibold);
    text-align: center;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .ts-name__text {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    animation: ts-name-in var(--ca-duration-base) var(--ca-ease-decelerate);
  }
  @keyframes ts-name-in {
    from { opacity: 0; transform: translateY(var(--ca-space-2)); }
  }
  @media (prefers-reduced-motion: reduce) {
    .ts-name__text { animation: none; }
  }
</style>
