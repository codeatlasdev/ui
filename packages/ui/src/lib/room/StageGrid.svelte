<script lang="ts" generics="T extends { id: string }">
  import { type Snippet, tick } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { room } from '../i18n/groups/room.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { bestFit, parseAspect, spotlightLayout, stableOrder, visibleCount } from './layout.js';
  import { toggleFullscreen, togglePictureInPicture } from './media.js';
  const t = useMessages(room);

  /**
   * StageGrid: the tiles of a voice or video room (#668). Fills its box (give it a height) with the
   * largest tiles of `aspect` that fit, no scroll; `spotlight` and `sidebar` show one tile large and
   * the rest in a strip.
   *
   * <StageGrid {tiles} bind:focusKey layout="spotlight">
   *   {#snippet tile(t, { size })}<StageTile name={t.name} … />{/snippet}
   * </StageGrid>
   */
  type Size = 'grid' | 'main' | 'strip';
  interface TileInfo {
    /** `grid` (gallery), `main` (the focused tile) or `strip` (the rest, beside or below it). */
    size: Size;
    focused: boolean;
    /** The cell in pixels, for sizing an avatar. */
    width: number;
    height: number;
    index: number;
  }

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
    tiles: T[];
    /** Renders one tile. Put a `StageTile` in it: the cell sizes it. */
    tile: Snippet<[T, TileInfo]>;
    /** Width over height of a tile: `"16/9"` (default), `"1/1"`, `"4/3"` or a number. */
    aspect?: string | number;
    /** Pixels between tiles. */
    gap?: number;
    /** Tiles that would be narrower than this are summarized as "+N". */
    minTileWidth?: number;
    /** Most tiles to show; the rest become "+N". */
    maxTiles?: number;
    /** `gallery` (all the same size), `spotlight` (focused tile with a strip below) or `sidebar` (strip at the end). */
    layout?: 'gallery' | 'spotlight' | 'sidebar';
    /** The `id` of the focused tile. Bindable; Enter on a tile sets it, Enter again clears it. */
    focusKey?: string;
    onfocuschange?: (key: string | undefined) => void;
    /** `true` keeps each tile where it first appeared, so a list sorted by who speaks does not reshuffle the stage. */
    stable?: boolean;
    /** Key that toggles full screen on the focused-by-keyboard tile; `null` turns it off. */
    fullscreenKey?: string | null;
    /** Key that toggles picture-in-picture for the `<video>` of the tile; `null` turns it off. */
    pipKey?: string | null;
    /** Content of the "+N" tile. Default: "+N". */
    overflow?: Snippet<[number, T[]]>;
    /** Accessible name of the stage. */
    'aria-label'?: string;
    class?: string;
  }

  let {
    tiles,
    tile,
    aspect = '16/9',
    gap = 8,
    minTileWidth = 160,
    maxTiles,
    layout = 'gallery',
    focusKey = $bindable(),
    onfocuschange,
    stable = true,
    fullscreenKey = 'f',
    pipKey = 'p',
    overflow,
    'aria-label': ariaLabel,
    class: className = '',
    ...rest
  }: Props = $props();

  let width = $state(0);
  let height = $state(0);
  let root = $state<HTMLElement | null>(null);
  const ratio = $derived(parseAspect(aspect));
  const area = $derived({ width, height });

  // The order tiles were first seen in. A plain variable: it is memory, not state to render.
  let seen: string[] = [];
  const ordered = $derived.by(() => {
    const byId = new Map(tiles.map((x) => [x.id, x]));
    const keys = stable ? stableOrder(seen, [...byId.keys()]) : [...byId.keys()];
    seen = keys;
    return keys.map((k) => byId.get(k) as T);
  });

  const spotlight = $derived(layout !== 'gallery' && ordered.length > 0);
  const focused = $derived(
    spotlight ? (ordered.find((x) => x.id === focusKey) ?? ordered[0]) : undefined
  );

  const gallery = $derived.by(() => {
    const total = ordered.length;
    let cells = visibleCount(total, area, { aspect: ratio, gap, minTileWidth, maxTiles });
    // The "+N" tile takes a cell, so one more tile than would fit is hidden; two cells at least.
    const more = cells < total;
    if (more) cells = Math.max(cells, 2);
    const shown = more ? cells - 1 : cells;
    return {
      shown: ordered.slice(0, shown),
      hidden: ordered.slice(shown),
      fit: bestFit(cells, area, { aspect: ratio, gap }),
    };
  });

  const split = $derived(
    spotlightLayout(area, { aspect: ratio, gap, side: layout === 'sidebar' ? 'end' : 'bottom' })
  );
  const strip = $derived(focused ? ordered.filter((x) => x !== focused) : []);
  const lone = $derived(strip.length === 0 ? bestFit(1, area, { aspect: ratio, gap }) : undefined);

  function setFocus(key: string | undefined) {
    focusKey = key;
    onfocuschange?.(key);
  }

  const items = () => (root ? [...root.querySelectorAll<HTMLElement>('[data-stage-tile]')] : []);
  const keyOf = (el: Element | null) => el?.closest<HTMLElement>('[data-stage-key]')?.dataset.stageKey;
  let lastKey: string | undefined;

  // One tab stop: the tile last focused, or the first. Arrow keys move among the others. Runs after the
  // tiles of this render are in the DOM (the first measure renders them a flush later).
  function syncTabStops() {
    const all = items();
    const active = all.find((el) => keyOf(el) === lastKey) ?? all[0];
    for (const el of all) el.tabIndex = el === active ? 0 : -1;
  }
  $effect(() => {
    void [gallery, strip, focused, layout];
    let live = true;
    tick().then(() => live && syncTabStops());
    return () => (live = false);
  });

  function onfocusin(e: FocusEvent) {
    const el = (e.target as Element).closest('[data-stage-tile]');
    if (!el) return;
    lastKey = keyOf(el);
    syncTabStops();
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const target = e.target as HTMLElement;
    const all = items();
    const at = all.indexOf(target);
    const cell = target.closest<HTMLElement>('[data-stage-key]');
    const go = (i: number) => {
      const next = all[Math.max(0, Math.min(all.length - 1, i))];
      if (next) {
        e.preventDefault();
        next.focus();
      }
    };
    if (at >= 0) {
      const cols = layout === 'gallery' ? Math.max(1, gallery.fit.cols) : 1;
      if (e.key === 'ArrowRight') return go(at + 1);
      if (e.key === 'ArrowLeft') return go(at - 1);
      if (e.key === 'ArrowDown') return go(at + (layout === 'gallery' ? cols : 1));
      if (e.key === 'ArrowUp') return go(at - (layout === 'gallery' ? cols : 1));
      if (e.key === 'Home') return go(0);
      if (e.key === 'End') return go(all.length - 1);
      if (e.key === 'Enter') {
        e.preventDefault();
        const key = keyOf(target);
        return setFocus(key === focused?.id || (!spotlight && key === focusKey) ? undefined : key);
      }
    }
    if (!cell || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (fullscreenKey && e.key === fullscreenKey) {
      e.preventDefault();
      void toggleFullscreen(cell);
    } else if (pipKey && e.key === pipKey) {
      const video = cell.querySelector('video');
      if (video) {
        e.preventDefault();
        void togglePictureInPicture(video);
      }
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  {...rest}
  bind:this={root}
  bind:clientWidth={width}
  bind:clientHeight={height}
  role="group"
  aria-label={ariaLabel ?? t().room.stage}
  class="ca-stage {className}"
  data-layout={layout}
  {onfocusin}
  {onkeydown}
>
  {#if width > 0 && height > 0}
    {#if !spotlight}
      <div
        class="ca-stage__grid"
        style="--ca-stage-w:{gallery.fit.width}px;--ca-stage-h:{gallery.fit.height}px;--ca-stage-gap:{gap}px"
      >
        {#each gallery.shown as item, index (item.id)}
          <div class="ca-stage__cell" data-stage-key={item.id} data-focused={item.id === focusKey ? '' : undefined}>
            {@render tile(item, { size: 'grid', focused: item.id === focusKey, width: gallery.fit.width, height: gallery.fit.height, index })}
          </div>
        {/each}
        {#if gallery.hidden.length}
          <div class="ca-stage__cell ca-stage__more" role="group" aria-label={t().room.more(gallery.hidden.length)}>
            {#if overflow}{@render overflow(gallery.hidden.length, gallery.hidden)}{:else}<span aria-hidden="true">+{gallery.hidden.length}</span>{/if}
          </div>
        {/if}
      </div>
    {:else if focused}
      <div
        class="ca-stage__spot"
        data-side={layout === 'sidebar' ? 'end' : 'bottom'}
        style="--ca-stage-gap:{gap}px;--ca-stage-main-w:{lone?.width ?? split.main.width}px;--ca-stage-main-h:{lone?.height ?? split.main.height}px;--ca-stage-strip-w:{split.strip.width}px;--ca-stage-strip-h:{split.strip.height}px"
      >
        <div class="ca-stage__cell ca-stage__main" data-stage-key={focused.id} data-focused>
          {@render tile(focused, { size: 'main', focused: true, width: lone?.width ?? split.main.width, height: lone?.height ?? split.main.height, index: 0 })}
        </div>
        {#if strip.length}
          <div class="ca-stage__strip">
            {#each strip as item, i (item.id)}
              <div class="ca-stage__cell ca-stage__thumb" data-stage-key={item.id}>
                {@render tile(item, { size: 'strip', focused: false, width: split.strip.width, height: split.strip.height, index: i + 1 })}
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-stage {
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* Wrapping flex, not a grid: a short last row is centred. Every cell has the one fitted size. */
    .ca-stage__grid {
      display: flex;
      flex-wrap: wrap;
      align-content: center;
      justify-content: center;
      gap: var(--ca-stage-gap);
      width: 100%;
      height: 100%;
    }
    .ca-stage__grid > .ca-stage__cell {
      width: var(--ca-stage-w);
      height: var(--ca-stage-h);
    }

    .ca-stage__cell { min-width: 0; min-height: 0; }
    .ca-stage__cell > :global(*) { width: 100%; height: 100%; }

    .ca-stage__more {
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-overlay);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-h5);
      font-weight: var(--ca-font-weight-semibold);
    }

    .ca-stage__spot {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--ca-stage-gap);
      width: 100%;
      height: 100%;
    }
    .ca-stage__spot[data-side='end'] { flex-direction: row; }
    .ca-stage__main {
      flex: none;
      width: var(--ca-stage-main-w);
      height: var(--ca-stage-main-h);
    }
    .ca-stage__strip {
      display: flex;
      gap: var(--ca-stage-gap);
      overflow: auto;
      max-width: 100%;
      max-height: 100%;
      scrollbar-width: none;
    }
    .ca-stage__spot[data-side='end'] .ca-stage__strip { flex-direction: column; }
    .ca-stage__thumb {
      flex: none;
      width: var(--ca-stage-strip-w);
      height: var(--ca-stage-strip-h);
    }
}
</style>
