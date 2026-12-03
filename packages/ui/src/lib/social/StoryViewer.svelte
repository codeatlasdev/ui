<script lang="ts" module>
  export interface StoryItem {
    /** Picture or video address. */
    src: string;
    /** `image` (default) or `video`; a video sets its own length. */
    type?: 'image' | 'video';
    /** Describes the picture; names the story for a screen reader. */
    alt?: string;
    /** Video poster. */
    poster?: string;
    /** Who posted it, shown in the header. */
    author?: string;
    /** Author photo URL. */
    avatar?: string;
    /** When, already formatted: "2 h". */
    time?: string;
    caption?: string;
    /** How long a picture stays, in ms. Default 5000. */
    duration?: number;
  }
</script>

<script lang="ts">
  import { chain } from '../utils/chain.js';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import { ChevronLeft, ChevronRight, Pause, Play, X } from '@lucide/svelte';
  import Avatar from '../components/Avatar/Avatar.svelte';
  import { modalLayer } from '../components/Dialog/modal-layer.svelte.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stories } from '../i18n/groups/stories.js';
  import { createIds, createPresence } from '../primitives/index.js';
  import { reducedMotion } from '../stores/reduced-motion.svelte.js';
  import { announce } from '../utils/announce.js';
  import { classifyRelease, clampIndex, segmentStates, tapZone } from './stories.js';
  const t = useMessages(stories);

  /**
   * StoryViewer: a full-screen viewer for a list of stories with one progress segment each.
   *
   * - Tap the right half to go forward, the left half to go back (never before the first; after the last
   *   it closes). Holding a press pauses; releasing resumes. Dragging down at least 96 px closes.
   * - Keys: ArrowRight/ArrowLeft move (mirrored in RTL), Space pauses or resumes, Escape closes.
   * - Under reduced motion the bar does not animate and nothing advances on its own: move by tap or key.
   *
   * <StoryViewer bind:open bind:index {items} onclose={() => markSeen()} />
   */
  interface Props extends Omit<HTMLDialogAttributes, 'open' | 'onclose' | 'class' | 'role' | 'aria-labelledby'> {
    class?: string;
    open?: boolean;
    items: StoryItem[];
    /** The story shown, bindable. */
    index?: number;
    /** Called with the new index each time the story changes (tap, key, or the bar running out). */
    onindex?: (index: number) => void;
    onclose?: () => void;
    /** Give the layer a browser-history entry so Back closes it. Default true. */
    history?: boolean;
  }

  let {
    class: className = '',
    open = $bindable(false),
    items,
    index = $bindable(0),
    onindex,
    onclose,
    history = true,
    ...rest
  }: Props = $props();

  const at = $derived(clampIndex(index, items.length));
  const item = $derived(items[at]);
  const states = $derived(segmentStates(at, items.length));
  const calm = $derived(reducedMotion.value);

  let paused = $state(false);
  let held = $state(false);
  let videoMs = $state(0);
  let video = $state<HTMLVideoElement>();
  const waiting = $derived(item?.type === 'video' && !videoMs);
  const stopped = $derived(paused || held || waiting);
  const ms = $derived(item?.type === 'video' ? videoMs : (item?.duration ?? 5000));

  function go(to: number) {
    if (to >= items.length) return dismiss();
    const next = clampIndex(to, items.length);
    if (next === at) return;
    index = next;
    onindex?.(next);
  }

  function dismiss() {
    if (!open) return;
    open = false;
    paused = held = false;
    onclose?.();
  }

  // A new story starts unpaused with its own length.
  $effect(() => {
    void at;
    untrack(() => {
      videoMs = 0;
      held = false;
    });
  });

  // What a screen reader hears when the story changes; the first one is the dialog opening.
  let announced = -1;
  $effect(() => {
    if (!open) {
      announced = -1;
      return;
    }
    const n = at;
    if (announced !== -1 && announced !== n) announce(t().stories.position(n + 1, items.length));
    announced = n;
  });

  // The <video> follows the pause.
  $effect(() => {
    if (!video) return;
    if (stopped || calm) video.pause();
    else video.play().catch(() => {});
  });

  function onkeydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const rtl = getComputedStyle(e.currentTarget as HTMLElement).direction === 'rtl';
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const step = (e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1);
      go(at + step);
    } else if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) {
      e.preventDefault();
      if (!calm) paused = !paused;
    }
  }

  // Pointer: down pauses at once, the release decides (tap, end of a hold, swipe down).
  let from: { id: number; x: number; y: number; t: number } | null = null;
  function down(e: PointerEvent) {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    held = true;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks cannot be captured; the stage still gets the release.
    }
  }
  function up(e: PointerEvent) {
    if (!from || from.id !== e.pointerId) return;
    const start = from;
    from = null;
    held = false;
    const el = e.currentTarget as HTMLElement;
    const kind = classifyRelease({ dx: e.clientX - start.x, dy: e.clientY - start.y, ms: performance.now() - start.t });
    if (kind === 'close') return dismiss();
    if (kind !== 'tap') return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    const zone = tapZone(e.clientX, el.getBoundingClientRect(), rtl);
    go(at + (zone === 'next' ? 1 : -1));
  }
  function cancel() {
    from = null;
    held = false;
  }

  const uid = $props.id();
  const ids = createIds(uid);
  const presence = createPresence(() => open);
</script>

{#if presence.present}
  <!-- An explicit role keeps `[role="dialog"]` selectors (and every engine) seeing the dialog. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <dialog {...rest}
    class="ca-story {className}"
    role="dialog"
    aria-labelledby={ids.part('title')}
    data-state={open ? 'open' : 'closed'}
    data-paused={stopped ? '' : undefined}
    data-calm={calm ? '' : undefined}
    {@attach presence.ref}
    {@attach modalLayer(() => ({ onDismiss: dismiss, outside: false, initial: 'container', closing: !open, history }))}
    onkeydown={chain(rest.onkeydown, onkeydown)}
  >
    <h2 id={ids.part('title')} class="ca-sr-only">{item?.alt || item?.author || t().stories.viewer}</h2>
    <div class="ca-story__frame" style:--ca-story-ms="{ms}ms">
      <div
        class="ca-story__stage"
        role="presentation"
        onpointerdown={down}
        onpointerup={up}
        onpointercancel={cancel}
      >
        {#if item}
          {#key at}
            {#if item.type === 'video'}
              <!-- svelte-ignore a11y_media_has_caption -->
              <video
                bind:this={video}
                class="ca-story__media"
                src={item.src}
                poster={item.poster}
                aria-label={item.alt || undefined}
                muted
                playsinline
                preload="auto"
                onloadedmetadata={(e) => (videoMs = Math.round(e.currentTarget.duration * 1000) || 0)}
              ></video>
            {:else}
              <img class="ca-story__media" src={item.src} alt={item.alt ?? ''} draggable="false" />
            {/if}
          {/key}
        {/if}
      </div>

      <div class="ca-story__top">
        <div
          class="ca-story__bars"
          role="progressbar"
          aria-label={t().stories.progress}
          aria-valuemin="1"
          aria-valuemax={items.length}
          aria-valuenow={at + 1}
          aria-valuetext={t().stories.position(at + 1, items.length)}
        >
          {#each states as state, i (i)}
            <span class="ca-story__seg" data-state={state}>
              <span class="ca-story__fill" onanimationend={() => state === 'active' && !calm && go(at + 1)}></span>
            </span>
          {/each}
        </div>
        <div class="ca-story__head">
          {#if item?.author}
            <Avatar src={item.avatar} alt={item.author} size="sm" decorative />
            <span class="ca-story__author">{item.author}</span>
          {/if}
          {#if item?.time}<span class="ca-story__time">{item.time}</span>{/if}
          <span class="ca-story__spacer"></span>
          {#if !calm}
            <button
              type="button"
              class="ca-story__btn"
              aria-label={paused ? t().stories.play : t().stories.pause}
              onclick={() => (paused = !paused)}
            >
              {#if paused}<Play size={20} stroke-width={2} />{:else}<Pause size={20} stroke-width={2} />{/if}
            </button>
          {/if}
          <button type="button" class="ca-story__btn" aria-label={t().stories.close} onclick={dismiss}>
            <X size={20} stroke-width={2} />
          </button>
        </div>
      </div>

      {#if item?.caption}
        <p class="ca-story__caption">{item.caption}</p>
      {/if}
    </div>
    <button
      type="button"
      class="ca-story__nav ca-story__nav--prev"
      aria-label={t().stories.previous}
      aria-disabled={at === 0}
      onclick={() => go(at - 1)}
    >
      <ChevronLeft size={22} stroke-width={2} />
    </button>
    <button
      type="button"
      class="ca-story__nav ca-story__nav--next"
      aria-label={t().stories.next}
      onclick={() => go(at + 1)}
    >
      <ChevronRight size={22} stroke-width={2} />
    </button>
  </dialog>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(dialog.ca-story) {
    /* On-media colours, named once: the stage is black, its controls white, every scrim a mix of the two. */
    --ca-story-fg: oklch(1 0 0);
    --ca-story-bg: oklch(0 0 0);
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    border: 0;
    padding: 0;
    background: color-mix(in oklab, var(--ca-story-bg) 92%, transparent);
    color: var(--ca-story-fg);
    font: var(--ca-font-size-body1) / var(--ca-line-height-body) var(--ca-font-sans);
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    /* The container takes focus on open: keep the global ring (white on this dark surface) off its edge. */
    outline-color: transparent;
    --ca-focus-ring: var(--ca-story-fg);
    overflow: hidden;
  }
  :global(dialog.ca-story:not([open])) { display: none; }
  :global(dialog.ca-story::backdrop) { background: transparent; }

  /* A 9:16 column, as tall as the screen allows. */
  :global(.ca-story__frame) {
    position: relative;
    block-size: 100%;
    max-inline-size: 100%;
    aspect-ratio: 9 / 16;
    background: var(--ca-story-bg);
    overflow: hidden;
    border-radius: var(--ca-radius-lg);
  }
  @media (max-width: 599.98px) {
    :global(.ca-story__frame) { inline-size: 100%; aspect-ratio: auto; border-radius: 0; }
  }
  /* Vertical drags belong to the gesture, not to page scroll. */
  :global(.ca-story__stage) { position: absolute; inset: 0; touch-action: none; user-select: none; }
  :global(.ca-story__media) {
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
    -webkit-user-drag: none;
  }

  :global(.ca-story__top) {
    position: absolute;
    inset-inline: 0;
    top: 0;
    padding:
      max(var(--ca-space-2), var(--ca-safe-top))
      var(--ca-space-3)
      var(--ca-space-6);
    background: linear-gradient(color-mix(in oklab, var(--ca-story-bg) 60%, transparent), transparent);
    pointer-events: none;
  }
  :global(.ca-story__bars) { display: flex; gap: var(--ca-space-1); }
  :global(.ca-story__seg) {
    flex: 1;
    block-size: var(--ca-space-0-5);
    min-block-size: var(--ca-border-width-strong);
    border-radius: var(--ca-radius-pill);
    background: color-mix(in oklab, var(--ca-story-fg) 35%, transparent);
    overflow: hidden;
  }
  :global(.ca-story__fill) {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    background: var(--ca-story-fg);
    transform-origin: left center;
    transform: scaleX(0);
  }
  :global([dir="rtl"] .ca-story__fill) { transform-origin: right center; }
  :global(.ca-story__seg[data-state="done"] .ca-story__fill) { transform: scaleX(1); }
  :global(.ca-story__seg[data-state="active"] .ca-story__fill) {
    animation: ca-story-fill var(--ca-story-ms, 5000ms) linear forwards;
  }
  :global(.ca-story[data-paused] .ca-story__seg[data-state="active"] .ca-story__fill) {
    animation-play-state: paused;
  }
  /* Reduced motion: the active segment is simply full; nothing advances by itself. */
  :global(.ca-story[data-calm] .ca-story__seg[data-state="active"] .ca-story__fill) {
    animation: none;
    transform: scaleX(1);
  }
  /* Closing: the bar stops, so the exit waits only for the dialog's own fade. */
  :global(.ca-story[data-state="closed"] .ca-story__fill) { animation: none; }
  @keyframes ca-story-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }

  :global(.ca-story__head) {
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    margin-block-start: var(--ca-space-2);
  }
  :global(.ca-story__author) { font-weight: var(--ca-font-weight-semibold); }
  :global(.ca-story__time) { color: color-mix(in oklab, var(--ca-story-fg) 75%, transparent); font-size: var(--ca-font-size-caption); }
  :global(.ca-story__spacer) { flex: 1; }

  :global(.ca-story__btn),
  :global(.ca-story__nav) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    inline-size: var(--ca-touch-target);
    block-size: var(--ca-touch-target);
    border: none;
    border-radius: var(--ca-radius-pill);
    background: color-mix(in oklab, var(--ca-story-bg) 45%, transparent);
    color: var(--ca-story-fg);
    pointer-events: auto;
    -webkit-tap-highlight-color: transparent;
  }
  :global(.ca-story__btn:hover),
  :global(.ca-story__nav:hover:not([aria-disabled="true"])) { background: color-mix(in oklab, var(--ca-story-bg) 70%, transparent); }
  :global(.ca-story__nav) {
    position: absolute;
    top: 50%;
    translate: 0 -50%;
  }
  :global(.ca-story__nav--prev) { inset-inline-start: max(var(--ca-space-3), var(--ca-safe-left)); }
  :global(.ca-story__nav--next) { inset-inline-end: max(var(--ca-space-3), var(--ca-safe-right)); }
  :global(.ca-story__nav[aria-disabled="true"]) {
    background: transparent;
    box-shadow: inset 0 0 0 var(--ca-border-width) color-mix(in oklab, var(--ca-story-fg) 60%, transparent);
  }
  :global([dir="rtl"] .ca-story__nav svg) { scale: -1 1; }

  :global(.ca-story__caption) {
    position: absolute;
    inset-inline: 0;
    bottom: 0;
    margin: 0;
    padding: var(--ca-space-8) var(--ca-space-4) max(var(--ca-space-4), var(--ca-safe-bottom));
    background: linear-gradient(transparent, color-mix(in oklab, var(--ca-story-bg) 70%, transparent));
    text-align: center;
    pointer-events: none;
  }

  @media (forced-colors: active) {
    :global(.ca-story__btn),
    :global(.ca-story__nav) { border: 1px solid CanvasText; background: Canvas; color: CanvasText; }
    :global(.ca-story__seg) { border: 1px solid CanvasText; background: Canvas; }
    :global(.ca-story__fill) { background: Highlight; }
  }

  :global(.ca-story[data-state="open"]) { animation: ca-story-in var(--ca-enter-fast) var(--ca-ease-decelerate) both; }
  :global(.ca-story[data-state="closed"]) { animation: ca-story-out var(--ca-enter-fast) var(--ca-ease-standard) both; }
  @keyframes ca-story-in { from { opacity: 0; } }
  @keyframes ca-story-out { to { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    :global(.ca-story) { animation: none !important; }
  }
}
</style>
