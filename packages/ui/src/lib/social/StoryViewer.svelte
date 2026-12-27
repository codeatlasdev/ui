<script lang="ts" module>
  export interface StoryItem {
    /** Picture or video address. Leave it out for a story drawn by the `content` snippet. */
    src?: string;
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
  import '../components/layer-text.css';
  import { chain } from '../utils/chain.js';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { untrack, type Snippet } from 'svelte';
  import { ChevronLeft, ChevronRight, Pause, Play, X } from '@lucide/svelte';
  import Avatar from '../components/Avatar/Avatar.svelte';
  import { modalLayer } from '../components/Dialog/modal-layer.svelte.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stories } from '../i18n/groups/stories.js';
  import { createIds, createPresence } from '../primitives/index.js';
  import { reducedMotion } from '../stores/reduced-motion.svelte.js';
  import { announce } from '../utils/announce.js';
  import { classifyRelease, clampIndex, segmentStates, tapZone } from './stories.js';
  import { storyScroll } from './story-scroll.js';
  import './story-viewer.css';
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
    /** Draws the story itself (text, a card), over its media if it has any. A tap, a hold and a swipe work on it. */
    content?: Snippet<[StoryItem, number]>;
    /** Controls under the story (reply, react). Presses and keys in them never move or pause it. */
    actions?: Snippet<[StoryItem, number]>;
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
    content,
    actions,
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
  const clip = $derived(item?.type === 'video' && !!item.src);
  const waiting = $derived(clip && !videoMs);
  const stopped = $derived(paused || held || waiting);
  const ms = $derived(clip ? videoMs : (item?.duration ?? 5000));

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
    // A field, and anything in the app's actions, keeps its own keys.
    if ((e.target as Element).closest('.ca-story__actions, input, textarea, select, [contenteditable]')) return;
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
  let from: { id: number; x: number; y: number; t: number; scrolls: boolean } | null = null;
  function down(e: PointerEvent) {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    // A control in the content keeps its press; capturing the pointer would swallow its click.
    const at = e.target as Element;
    if (at.closest('a, button, input, select, textarea, label, summary')) return;
    const box = at.closest('.ca-story__content');
    const scrolls = !!box && box.scrollHeight > box.clientHeight;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), scrolls };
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
    // A drag over content that scrolls is a scroll, not the swipe to close.
    if (kind === 'close') return start.scrolls ? undefined : dismiss();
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

      <div class="ca-story__view">
        <div
          class="ca-story__stage"
          role="presentation"
          onpointerdown={down}
          onpointerup={up}
          onpointercancel={cancel}
        >
          {#if item}
            {#key at}
              {#if item.src && item.type === 'video'}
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
              {:else if item.src}
                <img class="ca-story__media" src={item.src} alt={item.alt ?? ''} draggable="false" />
              {/if}
              {#if content}
                <div class="ca-story__content" {@attach storyScroll}><div class="ca-story__body">{@render content(item, at)}</div></div>
              {/if}
            {/key}
          {/if}
        </div>

        {#if item?.caption}
          <p class="ca-story__caption">{item.caption}</p>
        {/if}
      </div>
      {#if actions && item}
        <div class="ca-story__actions">{@render actions(item, at)}</div>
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
