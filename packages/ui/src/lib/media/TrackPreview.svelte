<script module lang="ts">
  /** A rectangle in picture pixels. */
  export interface Region {
    x: number;
    y: number;
    width: number;
    height: number;
  }
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../i18n/state.svelte.js';
  import { screenCapture } from '../i18n/groups/screenCapture.js';
  import { clamp } from '../utils/math.js';
  const t = useMessages(screenCapture);

  /**
   * TrackPreview: a muted live preview of a video track (a screen capture) with a rectangle over it that is
   * 1 picture pixel = 1 pixel of the screen it will be shown on. Drag the rectangle or move it with the arrow
   * keys: 1% of the picture a press, 10% with Shift. The value text reads the area in picture pixels.
   *
   * - `region` is `{ x, y, width, height }` in picture pixels (`bind:region`). Unset, it starts centered at `size`.
   * - `size` is the rectangle's size, capped to the picture. @default 1920 x 1080
   *
   * Usage:
   *   <TrackPreview track={capture.track} bind:region size={{ width: 1280, height: 720 }} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-label'> {
    /** The video track to show, or `null` while nothing is captured. */
    track: MediaStreamTrack | null;
    /** Rectangle in picture pixels. */
    region?: Region | null;
    /** Size of the rectangle when `region` is unset. @default { width: 1920, height: 1080 } */
    size?: { width: number; height: number };
    /** Accessible name of the preview. Defaults to the localized "Screen preview". */
    label?: string;
    /** Extra class on the root. */
    class?: string;
  }

  let { track, region = $bindable(null), size = { width: 1920, height: 1080 }, label, class: className = '', ...rest }: Props = $props();

  let video = $state<HTMLVideoElement>();
  let stage = $state<HTMLElement>();
  let dims = $state<{ w: number; h: number } | null>(null);

  // The track feeds the element through a stream of its own; the capture's stream is left alone.
  $effect(() => {
    if (!video) return;
    const current = track;
    video.srcObject = current ? new MediaStream([current]) : null;
    const s = current?.getSettings();
    dims = s?.width && s.height ? { w: s.width, h: s.height } : null;
    return () => {
      video && (video.srcObject = null);
    };
  });

  function readSize() {
    if (video && video.videoWidth > 0) dims = { w: video.videoWidth, h: video.videoHeight };
  }

  const within = (n: number, max: number) => clamp(n, 0, Math.max(0, max));

  // The first region: the requested size, capped to the picture, centered.
  $effect(() => {
    if (!dims || region) return;
    const width = Math.min(size.width, dims.w);
    const height = Math.min(size.height, dims.h);
    region = { x: Math.round((dims.w - width) / 2), y: Math.round((dims.h - height) / 2), width, height };
  });

  function place(x: number, y: number) {
    if (!dims || !region) return;
    region = { ...region, x: within(Math.round(x), dims.w - region.width), y: within(Math.round(y), dims.h - region.height) };
  }

  const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function onKeydown(e: KeyboardEvent) {
    const d = KEYS[e.key];
    if (!d || !dims || !region || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1;
    place(region.x + d[0] * n * 0.01 * dims.w, region.y + d[1] * n * 0.01 * dims.h);
  }

  function onPointerdown(e: PointerEvent) {
    if (!dims || !region || !stage || e.button > 0) return;
    e.preventDefault();
    const box = stage.getBoundingClientRect();
    if (box.width <= 0) return;
    const scale = dims.w / box.width;
    const from = { px: e.clientX, py: e.clientY, x: region.x, y: region.y };
    const move = (m: PointerEvent) => place(from.x + (m.clientX - from.px) * scale, from.y + (m.clientY - from.py) * scale);
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    (e.currentTarget as HTMLElement).focus();
  }

  const pct = (n: number, of: number) => `${(n / of) * 100}%`;
  const room = $derived(dims && region ? dims.w - region.width : 0);
  const now = $derived(region && room > 0 ? Math.round((region.x / room) * 100) : 50);
</script>

<div {...rest} class="ca-trackpreview {className}" role="group" aria-label={label ?? t().screenCapture.preview}>
  <div bind:this={stage} class="ca-trackpreview__stage" style:--ca-trackpreview-ratio={dims ? dims.w / dims.h : 16 / 9}>
    <!-- The rectangle is the control and says what is in view; the picture itself carries no information to announce. -->
    <video
      bind:this={video}
      class="ca-trackpreview__video"
      autoplay
      muted
      playsinline
      aria-hidden="true"
      tabindex="-1"
      onloadedmetadata={readSize}
      onresize={readSize}
    ></video>
    {#if track && dims && region}
      <div
        class="ca-trackpreview__region"
        role="slider"
        tabindex="0"
        aria-label={t().screenCapture.region}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={now}
        aria-valuetext={t().screenCapture.area(region.width, region.height, region.x, region.y)}
        style="--_track-left:{pct(region.x, dims.w)};--_track-top:{pct(region.y, dims.h)};--_track-width:{pct(region.width, dims.w)};--_track-height:{pct(region.height, dims.h)}"
        onkeydown={onKeydown}
        onpointerdown={onPointerdown}
      ></div>
    {/if}
    {#if !track}
      <p class="ca-trackpreview__wait">{t().screenCapture.waiting}</p>
    {/if}
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-trackpreview {
      --ca-trackpreview-shade: oklch(0 0 0);
      min-inline-size: 0;
    }
    .ca-trackpreview__stage {
      position: relative;
      overflow: hidden;
      inline-size: min(100%, calc(var(--ca-vh) * 0.55 * var(--ca-trackpreview-ratio)));
      aspect-ratio: var(--ca-trackpreview-ratio);
      max-block-size: calc(var(--ca-vh) * 0.55);
      margin-inline: auto;
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-raised);
      touch-action: none;
      user-select: none;
    }
    .ca-trackpreview__video {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: fill;
      pointer-events: none;
    }
    .ca-trackpreview__region {
      position: absolute;
      left: var(--_track-left); top: var(--_track-top); width: var(--_track-width); height: var(--_track-height);
      box-sizing: border-box;
      border: var(--ca-border-width-strong) solid var(--ca-brand-contrast);
      outline: 1px solid var(--ca-brand-fill);
      box-shadow: 0 0 0 100vmax color-mix(in oklab, var(--ca-trackpreview-shade) 45%, transparent);
      touch-action: none;
      cursor: move;
    }
    .ca-trackpreview__wait {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      margin: 0;
      padding: var(--ca-space-4);
      text-align: center;
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-caption);
    }

    @media (forced-colors: active) {
      .ca-trackpreview__region {
        border-color: Highlight;
        outline-color: CanvasText;
        forced-color-adjust: none;
      }
    }
}
</style>
