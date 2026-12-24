<script lang="ts">
  import { Play } from '@lucide/svelte';
  import Dialog from '../components/Dialog/Dialog.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { videoPlayer } from '../i18n/groups/videoPlayer.js';
  import VideoPlayer, { type VideoChapter, type VideoTrack } from './VideoPlayer.svelte';
  import { formatTime } from './vtt.js';
  const t = useMessages(videoPlayer);

  /**
   * VideoCard: a thumbnail with the length, the title and a play button; it opens the `VideoPlayer` in a `Dialog`
   * (a bottom sheet below 900 px is `Sheet`'s job: here the dialog goes full screen on a phone).
   * The player is created when the dialog opens and removed when it closes, so a grid of cards loads no video.
   *
   * Usage:
   *   <VideoCard src="/help/invoice.mp4" poster="/help/invoice.jpg" title="Create an invoice" duration={90} aspect="9/16" />
   */
  interface Props {
    /** Video URL, opened in the player. */
    src: string;
    /** Name of the video: the card's title and the dialog's title. */
    title: string;
    /** Thumbnail image URL, also the player's poster. */
    poster?: string;
    /** Length in seconds, shown on the thumbnail. */
    duration?: number;
    /** `width/height` of the thumbnail and the picture. @default '16/9' */
    aspect?: string;
    /** Caption files for the player. */
    tracks?: VideoTrack[];
    /** Chapters for the player. */
    chapters?: VideoChapter[];
    /** The dialog opened or closed. */
    onOpenChange?: (open: boolean) => void;
    /** Player events (see `VideoPlayer`). */
    onplay?: (e: Event) => void;
    onprogress?: (percent: number) => void;
    onended?: (e: Event) => void;
    onerror?: (e: Event) => void;
    /** Extra class on the button. */
    class?: string;
  }

  let {
    src,
    title,
    poster,
    duration,
    aspect = '16/9',
    tracks,
    chapters,
    onOpenChange,
    onplay,
    onprogress,
    onended,
    onerror,
    class: className = '',
  }: Props = $props();

  let open = $state(false);
  let player = $state<VideoPlayer>();

  const ratio = $derived.by(() => {
    const [w, h] = aspect.split('/').map(Number);
    return w > 0 && (h ?? 1) > 0 ? w / (h ?? 1) : 16 / 9;
  });
  const length = $derived(duration ? formatTime(duration) : '');

  // The click that opened the dialog is the gesture that lets the video start with sound.
  $effect(() => {
    if (open && player) void player.play();
  });
</script>

<button
  type="button"
  class="ca-video-card {className}"
  aria-label={t().videoPlayer.card(title, length)}
  onclick={() => {
    open = true;
    onOpenChange?.(true);
  }}
>
  <!-- The title comes first in the DOM (so the label starts with the visible text, WCAG 2.5.3) and is drawn below. -->
  <span class="ca-video-card__title">{title}</span>
  <span class="ca-video-card__thumb" style:--ca-video-aspect={ratio}>
    {#if poster}<img class="ca-video-card__img" src={poster} alt="" loading="lazy" decoding="async" />{/if}
    <span class="ca-video-card__play" aria-hidden="true"><Play size={22} /></span>
    {#if length}<span class="ca-video-card__length">{length}</span>{/if}
  </span>
</button>

<Dialog
  bind:open
  {title}
  size={ratio < 1 ? 'sm' : 'lg'}
  fullscreenBelow="sm"
  onOpenChange={(o) => onOpenChange?.(o)}
>
  <VideoPlayer bind:this={player} {src} {poster} {aspect} {title} {tracks} {chapters} {duration} immersive={false} {onplay} {onprogress} {onended} {onerror} />
</Dialog>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-video-card {
      /* On-media colours, named once: the stage is black, its controls white, every scrim a mix of the two. */
      --ca-video-card-fg: oklch(1 0 0);
      --ca-video-card-bg: oklch(0 0 0);
      display: grid;
      gap: var(--ca-space-2);
      inline-size: 100%;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      text-align: start;
    }
    .ca-video-card__thumb {
      position: relative;
      display: block;
      overflow: hidden;
      aspect-ratio: var(--ca-video-aspect);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-raised);
    }
    .ca-video-card__img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .ca-video-card__play {
      position: absolute;
      inset: 0;
      margin: auto;
      display: grid;
      place-items: center;
      inline-size: var(--ca-touch-target);
      block-size: var(--ca-touch-target);
      border-radius: var(--ca-radius-pill);
      background: color-mix(in oklab, var(--ca-video-card-bg) 60%, transparent);
      color: var(--ca-video-card-fg);
      transition: transform var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-video-card:hover .ca-video-card__play {
      transform: scale(1.08);
    }
    .ca-video-card__length {
      position: absolute;
      inset-block-end: var(--ca-space-2);
      inset-inline-end: var(--ca-space-2);
      padding: var(--ca-space-0-5) var(--ca-space-2);
      border-radius: var(--ca-radius-sm);
      background: color-mix(in oklab, var(--ca-video-card-bg) 75%, transparent);
      color: var(--ca-video-card-fg);
      font-size: var(--ca-font-size-caption);
      font-variant-numeric: tabular-nums;
    }
    .ca-video-card__title {
      order: 2;
      font-weight: var(--ca-font-weight-semibold);
    }

    @media (prefers-reduced-motion: reduce) {
      .ca-video-card__play {
        transition: none;
      }
      .ca-video-card:hover .ca-video-card__play {
        transform: none;
      }
    }

    @media (forced-colors: active) {
      .ca-video-card__play,
      .ca-video-card__length {
        border: 1px solid CanvasText;
        background: Canvas;
        color: CanvasText;
        forced-color-adjust: none;
      }
    }
}
</style>
