<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { windowChrome } from '../i18n/groups/windowChrome.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import type { CaptionButton } from './plan.js';
  const t = useMessages(windowChrome);

  /**
   * CaptionButtons: minimize, maximize or restore, and close, drawn by the page (#1315). The hit area
   * is the full height of the row and, at the window's edge, reaches the edge (Fitts). `TitleRow` places
   * them from the platform probe; use this alone to place them yourself.
   *
   * <CaptionButtons buttons={['minimize', 'maximize', 'close']} glyphs="windows" {maximized}
   *   onminimize={…} onmaximize={…} onclose={…} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
    /** Which buttons, in order. */
    buttons: CaptionButton[];
    /** `windows`: 46 px wide, a red close. `symbolic`: round buttons like GNOME's. */
    glyphs?: 'windows' | 'symbolic';
    /** The window is maximized: the maximize button reads "Restore" and draws the restore glyph. */
    maximized?: boolean;
    onminimize?: () => void;
    onmaximize?: () => void;
    onclose?: () => void;
    class?: string;
  }
  let {
    buttons,
    glyphs = 'windows',
    maximized = false,
    onminimize,
    onmaximize,
    onclose,
    class: className = '',
    ...rest
  }: Props = $props();

  const handler = { minimize: () => onminimize?.(), maximize: () => onmaximize?.(), close: () => onclose?.() };
  const label = (b: CaptionButton) =>
    b === 'maximize' ? (maximized ? t().windowChrome.restore : t().windowChrome.maximize) : t().windowChrome[b];
</script>

<div {...rest} role="group" aria-label={rest['aria-label'] ?? t().windowChrome.captions} class="ca-captions {className}" data-glyphs={glyphs}>
  {#each buttons as b (b)}
    <button type="button" class="ca-caption" data-kind={b} aria-label={label(b)} onclick={handler[b]}>
      <svg class="ca-caption__glyph" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" focusable="false">
        {#if b === 'minimize'}
          <path d="M1 5h8" />
        {:else if b === 'maximize' && !maximized}
          <rect x="1.5" y="1.5" width="7" height="7" />
        {:else if b === 'maximize'}
          <path d="M3 1.5h5.5V7M1.5 3h5.5v5.5H1.5z" />
        {:else}
          <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
        {/if}
      </svg>
    </button>
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-captions {
      display: flex;
      align-self: stretch;
      flex: none;
    }
    .ca-caption {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-caption-width, 46px);
      height: 100%;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: transparent;
      color: var(--ca-text-primary);
      -webkit-app-region: no-drag;
      touch-action: manipulation;
    }
    .ca-caption__glyph {
      fill: none;
      stroke: currentColor;
      stroke-width: 1;
    }
    .ca-caption:hover { background: color-mix(in oklab, var(--ca-text-primary) 10%, transparent); }
    .ca-caption:active { background: color-mix(in oklab, var(--ca-text-primary) 16%, transparent); }
    .ca-caption[data-kind='close']:hover,
    .ca-caption[data-kind='close']:active {
      background: var(--ca-semantic-error);
      color: var(--ca-semantic-error-contrast);
    }
    .ca-caption:focus-visible { --ca-focus-offset: calc(var(--ca-border-width-focus) * -1); border-radius: 0; }

    /* GNOME: a 24 px disc inside a hit area that still spans the row, so the pointer target stays large. */
    .ca-captions[data-glyphs='symbolic'] { --ca-caption-width: 36px; }
    .ca-captions[data-glyphs='symbolic'] .ca-caption { background: transparent; position: relative; }
    .ca-captions[data-glyphs='symbolic'] .ca-caption::before {
      content: '';
      position: absolute;
      inset-block-start: 50%;
      inset-inline-start: 50%;
      --ca-caption-hit: 24px;
      width: var(--ca-caption-hit);
      height: var(--ca-caption-hit);
      margin-block-start: calc(var(--ca-caption-hit) / -2);
      margin-inline-start: calc(var(--ca-caption-hit) / -2);
      border-radius: 50%;
      background: color-mix(in oklab, var(--ca-text-primary) 8%, transparent);
    }
    .ca-captions[data-glyphs='symbolic'] .ca-caption:hover::before { background: color-mix(in oklab, var(--ca-text-primary) 16%, transparent); }
    .ca-captions[data-glyphs='symbolic'] .ca-caption[data-kind='close']:hover { background: transparent; color: var(--ca-text-primary); }
    .ca-captions[data-glyphs='symbolic'] .ca-caption[data-kind='close']:hover::before { background: var(--ca-semantic-error); }
    .ca-captions[data-glyphs='symbolic'] .ca-caption__glyph { position: relative; }
    @media (forced-colors: active) {
      .ca-caption:hover { background: Highlight; color: HighlightText; }
      .ca-captions[data-glyphs='symbolic'] .ca-caption::before { border: 1px solid CanvasText; }
    }
}
</style>
