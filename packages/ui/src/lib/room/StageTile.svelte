<script lang="ts">
  import { Expand, HeadphoneOff, MicOff, PictureInPicture2 } from '@lucide/svelte';
  import { type Snippet, untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { room } from '../i18n/groups/room.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { announce } from '../utils/announce.js';
  import Avatar from '../components/Avatar/Avatar.svelte';
  const t = useMessages(room);

  /**
   * StageTile: one participant of a voice or video room (#668).
   *
   * <StageTile name="Ana" speaking muted live={false} onfullscreen={(el) => toggleFullscreen(el)}>
   *   {#snippet media()}<video {@attach (el) => track.attach(el)}></video>{/snippet}
   *   {#snippet fallback()}<Avatar alt="Ana" size={76} />{/snippet}
   * </StageTile>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-label'> {
    /** The person's name: shown on the tile and spoken in its label. */
    name: string;
    /** Draws the speaking ring and names the state. */
    speaking?: boolean;
    /** Microphone off: badge and label. */
    muted?: boolean;
    /** Deafened: badge and label. */
    deafened?: boolean;
    /** A live screen share: the "LIVE" badge and label. */
    live?: boolean;
    /** `false` shows `fallback` instead of `media` (camera off). */
    video?: boolean;
    /** The picture: a `<video>`, a canvas. Shown while `video` is `true`. */
    media?: Snippet;
    /** Shown while `video` is `false`, or when there is no `media`. Default: the person's initials in an `Avatar`. */
    fallback?: Snippet;
    /** Extra overlay content next to the name (a connection badge). */
    children?: Snippet;
    /** Shows a full screen button; called with the tile's element. See `toggleFullscreen`. */
    onfullscreen?: (el: HTMLElement) => void;
    /** Shows a picture-in-picture button; called with the tile's `<video>` (or `null`). See `togglePictureInPicture`. */
    onpip?: (video: HTMLVideoElement | null) => void;
    /** `true` while the tile is the fullscreen one: the button reads "Exit full screen". */
    fullscreen?: boolean;
    /** Announces "{name} is speaking" politely when `speaking` turns on, at most once per `announceEvery`. */
    announceSpeaking?: boolean;
    /** Minimum milliseconds between two speaking announcements of this tile. */
    announceEvery?: number;
    class?: string;
  }

  let {
    name,
    speaking = false,
    muted = false,
    deafened = false,
    live = false,
    video = true,
    media,
    fallback,
    children,
    onfullscreen,
    onpip,
    fullscreen = false,
    announceSpeaking = false,
    announceEvery = 3000,
    class: className = '',
    ...rest
  }: Props = $props();

  let root = $state<HTMLElement | null>(null);

  const label = $derived(
    [
      name,
      speaking && t().room.speaking,
      muted && t().room.muted,
      deafened && t().room.deafened,
      live && t().room.liveShare,
    ]
      .filter(Boolean)
      .join(', ')
  );

  let lastSpoken = -Infinity;
  $effect(() => {
    if (!announceSpeaking || !speaking) return;
    const now = performance.now();
    if (now - lastSpoken < untrack(() => announceEvery)) return;
    lastSpoken = now;
    announce(untrack(() => t().room.speakingNow(name)), 'polite');
  });
</script>

<div
  {...rest}
  bind:this={root}
  role="group"
  tabindex="-1"
  aria-label={label}
  class="ca-stage-tile {className}"
  data-stage-tile
  data-speaking={speaking ? '' : undefined}
  data-live={live ? '' : undefined}
  data-muted={muted ? '' : undefined}
>
  <div class="ca-stage-tile__media">
    {#if video && media}
      {@render media()}
    {:else if fallback}
      {@render fallback()}
    {:else}
      <Avatar alt={name} decorative size={64} />
    {/if}
  </div>
  <span class="ca-stage-tile__ring" aria-hidden="true"></span>

  <div class="ca-stage-tile__bar">
    <span class="ca-stage-tile__name">{name}</span>
    {#if muted}<MicOff size={14} aria-hidden="true" />{/if}
    {#if deafened}<HeadphoneOff size={14} aria-hidden="true" />{/if}
    {#if live}<span class="ca-stage-tile__live">{t().room.live}</span>{/if}
    {@render children?.()}
  </div>

  {#if onfullscreen || onpip}
    <div class="ca-stage-tile__actions">
      {#if onpip}
        <button
          type="button"
          class="ca-stage-tile__btn"
          aria-label={t().room.pip}
          onclick={() => onpip(root?.querySelector('video') ?? null)}
        ><PictureInPicture2 size={16} aria-hidden="true" /></button>
      {/if}
      {#if onfullscreen}
        <button
          type="button"
          class="ca-stage-tile__btn"
          aria-label={fullscreen ? t().room.exitFullscreen : t().room.fullscreen}
          onclick={() => root && onfullscreen(root)}
        ><Expand size={16} aria-hidden="true" /></button>
      {/if}
    </div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-stage-tile {
      /* On-media colours, named once: the stage is black, its controls white, every scrim a mix of the two. */
      --ca-stage-tile-fg: oklch(1 0 0);
      --ca-stage-tile-bg: oklch(0 0 0);
      position: relative;
      width: 100%;
      height: 100%;
      min-width: 0;
      overflow: hidden;
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      container-type: inline-size;
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
    }

    .ca-stage-tile__media {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ca-stage-tile__media > :global(video),
    .ca-stage-tile__media > :global(canvas) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    /* The speaking ring is a fixed border whose opacity changes: compositor only, and a border
       survives forced colors (a box-shadow would not). */
    .ca-stage-tile__ring {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      border: calc(var(--ca-border-width-strong) + 1px) solid var(--ca-semantic-success);
      box-sizing: border-box;
      pointer-events: none;
      opacity: 0;
    }
    .ca-stage-tile[data-speaking] .ca-stage-tile__ring { opacity: 1; }
    @media (prefers-reduced-motion: no-preference) {
      .ca-stage-tile__ring { transition: opacity var(--ca-duration-fast) var(--ca-ease-standard); }
    }
    @media (forced-colors: active) {
      .ca-stage-tile__ring { border-color: Highlight; }
    }

    /* A solid scrim, never a backdrop blur: it costs nothing on a CPU-rasterized WebView. */
    .ca-stage-tile__bar {
      position: absolute;
      inset-inline: var(--ca-space-2);
      inset-block-end: var(--ca-space-2);
      display: flex;
      align-items: center;
      gap: var(--ca-space-1-5);
      max-width: calc(100% - var(--ca-space-4));
      width: fit-content;
      padding: var(--ca-space-0-5) var(--ca-space-2);
      border-radius: var(--ca-radius-sm);
      background: color-mix(in oklab, var(--ca-stage-tile-bg) 68%, transparent);
      color: var(--ca-stage-tile-fg);
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-line-height-snug);
    }
    .ca-stage-tile__name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ca-stage-tile__live {
      padding-inline: var(--ca-space-1);
      border-radius: var(--ca-radius-xs);
      background: var(--ca-semantic-error);
      color: var(--ca-semantic-error-contrast);
      font-weight: var(--ca-font-weight-bold);
      letter-spacing: var(--ca-stage-tile-live-tracking, 0.04em);
    }
    @container (max-width: 120px) {
      .ca-stage-tile__bar { max-width: calc(100% - var(--ca-space-2)); inset-inline-start: var(--ca-space-1); inset-block-end: var(--ca-space-1); }
      .ca-stage-tile__live { display: none; }
    }

    .ca-stage-tile__actions {
      position: absolute;
      inset-block-start: var(--ca-space-2);
      inset-inline-end: var(--ca-space-2);
      display: flex;
      gap: var(--ca-space-1);
      visibility: hidden;
    }
    .ca-stage-tile:hover .ca-stage-tile__actions,
    .ca-stage-tile:focus-within .ca-stage-tile__actions { visibility: visible; }
    @media (hover: none) {
      .ca-stage-tile__actions { visibility: visible; }
    }
    .ca-stage-tile__btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: var(--ca-control-height);
      min-height: var(--ca-control-height);
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-sm);
      background: color-mix(in oklab, var(--ca-stage-tile-bg) 68%, transparent);
      color: var(--ca-stage-tile-fg);
      font: inherit;
    }
    .ca-stage-tile__btn:hover { background: color-mix(in oklab, var(--ca-stage-tile-bg) 82%, transparent); }
    @media (forced-colors: active) {
      .ca-stage-tile__bar, .ca-stage-tile__btn { border: 1px solid CanvasText; }
    }
}
</style>
