<script module lang="ts">
  import type { Chapter } from './vtt.js';

  /** One caption file. `srclang` is a BCP 47 tag (`pt-BR`) and what the language list returns. */
  export interface VideoTrack {
    src: string;
    srclang: string;
    label: string;
    /** The language shown when captions are turned on. Default: the first track. */
    default?: boolean;
  }
  export type VideoChapter = Chapter;

  /** The one player allowed to play: starting another pauses this one. */
  let current: HTMLVideoElement | null = null;
</script>

<script lang="ts">
  import './video-player.css';
  import { chain } from '../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { onDestroy, untrack } from 'svelte';
  import { Captions, Maximize, Minimize, Pause, Play, Volume2, VolumeX, X } from '@lucide/svelte';
  import VideoExtraControls from './VideoExtraControls.svelte';
  import { useCaptions } from './video-captions.svelte.js';
  import { scrubTarget } from './video-scrub-keys.js';
  import { createSwipe } from './video-swipe.js';
  import { setMediaSession } from './video-media-session.js';
  import Spinner from '../components/Spinner/Spinner.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { videoPlayer } from '../i18n/groups/videoPlayer.js';
  import { lockScroll } from '../primitives/scroll-lock.js';
  import { trapFocus } from '../primitives/focus.js';
  import { reducedMotion } from '../stores/reduced-motion.svelte.js';
  import { devWarn } from '../utils/dev-warn.js';
  import { scrubTime, setMediaTime } from '../utils/media-seek.js';
  import { chapterAt, cueAt, formatTime, sortChapters } from './vtt.js';
  import { mediaBelow } from '../components/Layout/breakpoints.js';
  const t = useMessages(videoPlayer);

  /**
   * VideoPlayer: a video player with its own controls (the native ones are unstyled, differ per browser and
   * are poor on a phone), drawn from `--ca-*` tokens.
   *
   * - Big play and pause button over the picture, a progress bar with chapter markers and the chapter name,
   *   the time, speed (1x, 1.25x, 1.5x), captions on and off, mute and full screen.
   * - Captions: pass `.vtt` files in `tracks`; the player fetches and draws them itself (styled by tokens, above the
   *   controls), and shows a language list when there are several. The files must be same-origin or served with CORS.
   * - The picture keeps its `aspect` (`16/9`, `9/16`, `4/3`…) before anything loads, so nothing shifts. `preload` is `none`:
   *   no request until the first interaction (poster only). Always `playsinline`.
   * - A vertical video on a phone opens immersive on play (the whole screen, like Stories); swipe down, Escape or
   *   the close button leaves it and pauses. Turn it off with `immersive={false}`.
   * - Keys (focus inside the player): Space play and pause, Left and Right seek 5 s, `c` captions, `f` full screen,
   *   `m` mute. On the progress bar: Home, End, Page Up and Page Down (next and previous chapter, else 10 s).
   * - `autoplay` only runs when `muted` is also set and the person has not asked for reduced motion (then the poster stays).
   *   A looping video has the same pause button as any other (WCAG 2.2.2).
   * - `bind:rate`, `bind:captions`, `bind:muted` and `bind:volume` keep what the person chose, `onpreferencechange`
   *   reports it. Giving `volume` adds the volume slider; `pip` a picture-in-picture button where supported.
   * - Media Session (lock screen and media keys): title, poster, play, pause and seek.
   * - `onplay`, `onpause`, `onprogress(percent)` (each new whole percent, 0 to 100), `onended` and `onerror`
   *   tell you who watched. On `onerror` the player shows its own message: hide the item if you prefer.
   *
   * Usage:
   *   <VideoPlayer src="/help/invoice.mp4" poster="/help/invoice.jpg" aspect="9/16" title="Create an invoice"
   *     tracks={[{ src: '/help/invoice.pt.vtt', srclang: 'pt-BR', label: 'Português' }]}
   *     chapters={[{ start: 0, title: 'Start' }, { start: 24, title: 'Send' }]} onprogress={track} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'onplay' | 'onpause' | 'onprogress' | 'onended' | 'onerror' | 'class' | 'role' | 'aria-label' | 'aria-busy'> {
    /** Video URL. Not requested until the first interaction while `preload` is `none`. */
    src: string;
    /** Poster image URL, shown before the first frame. */
    poster?: string;
    /** `width/height` of the picture: `16/9`, `9/16`, `4/3`, `1/1`, or a number. @default '16/9' */
    aspect?: string;
    /** Caption files (`.vtt`). */
    tracks?: VideoTrack[];
    /** Named points of the video, in seconds. */
    chapters?: VideoChapter[];
    /** Length in seconds, shown before the metadata loads. Replaced by the real length once known. */
    duration?: number;
    /** Playback speeds the rate button cycles through. */
    rates?: number[];
    /** `none` loads nothing until the first interaction; `metadata` reads the length at once. */
    preload?: 'none' | 'metadata';
    /** Starts by itself. Needs `muted`, and is ignored under `prefers-reduced-motion`. */
    autoplay?: boolean;
    /** Bindable. Starts muted, and follows the mute button. */
    muted?: boolean;
    /** Bindable. Playback speed. Default: the first of `rates`. */
    rate?: number;
    /** Bindable. Captions on. */
    captions?: boolean;
    /** Bindable, 0 to 1. Given, the player shows a volume slider. */
    volume?: number;
    /** A picture-in-picture button, where the browser supports it. */
    pip?: boolean;
    /** Seconds where the first play starts. */
    startAt?: number;
    /** The person changed the speed, captions, mute or volume. */
    onpreferencechange?: (preferences: { rate: number; captions: boolean; muted: boolean; volume: number | undefined }) => void;
    /** Starts over at the end. */
    loop?: boolean;
    /** Vertical video on a phone opens immersive on play. @default true */
    immersive?: boolean;
    /** Name of the player when there is no `title`. Defaults to the localized "Video". */
    label?: string;
    /** Name of the video (accessible name of the player and the Media Session title). */
    title?: string;
    onplay?: (e: Event) => void;
    onpause?: (e: Event) => void;
    /** Each time the played share moves to a new whole percent, 0 to 100. */
    onprogress?: (percent: number) => void;
    onended?: (e: Event) => void;
    /** The video cannot be loaded or played. */
    onerror?: (e: Event) => void;
    /** Extra class on the root. */
    class?: string;
  }

  let {
    src,
    poster,
    aspect = '16/9',
    tracks = [],
    chapters = [],
    duration,
    rates = [1, 1.25, 1.5],
    preload = 'none',
    autoplay = false,
    muted = $bindable(false),
    rate = $bindable(),
    captions = $bindable(false),
    volume = $bindable(),
    pip = false,
    startAt,
    onpreferencechange,
    loop = false,
    immersive: allowImmersive = true,
    label,
    title,
    onplay,
    onpause,
    onprogress,
    onended,
    onerror,
    class: className = '',
    ...rest
  }: Props = $props();

  let video = $state<HTMLVideoElement>();
  let root = $state<HTMLElement>();
  let frame = $state<HTMLElement>();
  let scrubber = $state<HTMLElement>();

  const ratio = $derived.by(() => {
    const [w, h] = aspect.split('/').map(Number);
    return w > 0 && (h ?? 1) > 0 ? w / (h ?? 1) : 16 / 9;
  });

  // Autoplay is a muted, motion-allowed start: anything else would be blocked by the browser or ignored by the person.
  if (untrack(() => autoplay && !muted))
    devWarn('video-autoplay', '<VideoPlayer autoplay> needs `muted`: browsers block sound that starts by itself, so it does not autoplay. Add `muted`.');
  const autoplayOn = $derived(autoplay && muted && !reducedMotion.value);

  // Seeded once: these are initial choices; later plays attach the source anyway.
  let started = $state(untrack(() => preload === 'metadata' || (autoplay && muted && !reducedMotion.value)));
  let playing = $state(false);
  let busy = $state(false);
  let failed = $state(false);
  let time = $state(0);
  let realDuration = $state<number>();
  let pendingStart = true;
  let lang = $state(untrack(() => (tracks.find((x) => x.default) ?? tracks[0])?.srclang ?? ''));
  let isFullscreen = $state(false);
  let inImmersive = $state(false);
  let dragY = $state(0);
  let raf = 0;
  let lastPercent = -1;

  const total = $derived(realDuration ?? duration ?? 0);
  const speed = $derived(rate ?? rates[0] ?? 1);
  const sorted = $derived(sortChapters(chapters));
  const chapterIndex = $derived(chapterAt(sorted, time));
  const chapter = $derived(chapterIndex >= 0 ? sorted[chapterIndex] : undefined);
  const fraction = $derived(total > 0 ? Math.min(1, time / total) : 0);
  const track = $derived(tracks.find((x) => x.srclang === lang) ?? tracks[0]);
  const file = useCaptions(() => (captions ? track?.src : undefined));
  const cue = $derived(captions ? cueAt(file.cues, time) : undefined);
  const fullscreenOk = $derived(
    typeof document !== 'undefined' && (document.fullscreenEnabled || typeof (video as HTMLVideoElement & { webkitEnterFullscreen?: unknown } | undefined)?.webkitEnterFullscreen === 'function')
  );
  const valuetext = $derived(
    t().videoPlayer.position(formatTime(time), formatTime(total)) + (chapter ? `, ${t().videoPlayer.chapter(chapter.title)}` : '')
  );

  const mediaSrc = $derived(started ? src : undefined);

  $effect(() => {
    if (video) video.playbackRate = speed;
  });
  $effect(() => {
    if (video && volume !== undefined) video.volume = Math.min(1, Math.max(0, volume));
  });

  // A new `src` starts over.
  let lastSrc = untrack(() => src);
  $effect(() => {
    if (src === lastSrc) return;
    lastSrc = src;
    time = 0;
    realDuration = undefined;
    failed = false;
    playing = false;
    lastPercent = -1;
    pendingStart = true;
  });

  function sync() {
    if (!video) return;
    time = video.currentTime;
    if (total > 0) {
      const pct = Math.min(100, Math.floor((time / total) * 100));
      if (pct !== lastPercent) {
        lastPercent = pct;
        onprogress?.(pct);
      }
    }
  }
  function tick() {
    sync();
    raf = playing ? requestAnimationFrame(tick) : 0;
  }

  function readDuration() {
    const d = video?.duration;
    if (d !== undefined && Number.isFinite(d)) realDuration = d;
  }

  /** The first play starts at `startAt`, once the video knows its length. */
  function applyStart() {
    if (!pendingStart || !video) return;
    pendingStart = false;
    if (startAt && startAt > 0) video.currentTime = startAt;
  }

  function onPlay(e: Event) {
    if (current && current !== video) current.pause();
    current = video ?? null;
    playing = true;
    if (!raf) raf = requestAnimationFrame(tick);
    if (video && video.readyState >= 1) applyStart();
    setMediaSession({ title: title ?? label ?? t().videoPlayer.label, poster, play, pause, time: () => time, seek: seekTo });
    onplay?.(e);
  }
  function onPause(e: Event) {
    playing = false;
    sync();
    onpause?.(e);
  }
  function onEnded(e: Event) {
    playing = false;
    busy = false;
    sync();
    if (lastPercent !== 100) {
      lastPercent = 100;
      onprogress?.(100);
    }
    onended?.(e);
  }
  function onError(e: Event) {
    // Without a src the element has nothing to fail on (a lazy player that was never started).
    if (!started) return;
    failed = true;
    busy = false;
    playing = false;
    onerror?.(e);
  }

  async function play() {
    if (!video || failed) return;
    if (!started) {
      started = true;
      busy = true;
      await Promise.resolve(); // let the src attribute land before play()
    }
    try {
      await video.play();
    } catch (err) {
      // An aborted play (paused or src swapped meanwhile) is not an error; the `error` event reports real ones.
      if (!(err instanceof DOMException && err.name === 'AbortError')) busy = false;
    }
  }
  function pause() {
    video?.pause();
  }

  const phone = () =>
    typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && matchMedia(mediaBelow('sm')).matches;

  async function toggle() {
    if (playing) return pause();
    if (!inImmersive && allowImmersive && ratio < 1 && phone()) inImmersive = true;
    await play();
  }

  /** Seeks to `seconds`, loading the video first when it is still lazy (seeking is not playing). */
  async function seekTo(seconds: number) {
    if (!video || failed || total <= 0) return;
    const next = Math.min(total, Math.max(0, seconds));
    time = next;
    pendingStart = false;
    if (!started) {
      started = true;
      await Promise.resolve();
    }
    setMediaTime(video, next);
    sync();
  }

  const report = () => onpreferencechange?.({ rate: rate ?? rates[0] ?? 1, captions, muted, volume });
  function cycleRate() {
    rate = rates[(rates.indexOf(speed) + 1) % Math.max(rates.length, 1)] ?? 1;
    report();
  }
  function toggleMute() {
    muted = !muted;
    report();
  }
  function toggleCaptions() {
    if (!tracks.length) return;
    captions = !captions;
    report();
  }
  function setVolume(next: number) {
    volume = next;
    if (next > 0) muted = false;
    // Both before the element's `volumechange`, which must find them already agreeing.
    if (video) Object.assign(video, { muted, volume: next });
    report();
  }
  /** The browser's own controls (the picture-in-picture window) may change them too. */
  function onVolumeChange() {
    if (!video) return;
    const level = volume === undefined ? undefined : video.volume;
    if (video.muted === muted && level === volume) return;
    muted = video.muted;
    volume = level;
    report();
  }

  async function toggleFullscreen() {
    if (!frame || !video) return;
    if (document.fullscreenElement) return void (await document.exitFullscreen());
    const ios = video as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    if (frame.requestFullscreen) await frame.requestFullscreen().catch(() => {});
    else ios.webkitEnterFullscreen?.();
  }
  $effect(() => {
    const on = () => (isFullscreen = !!frame && document.fullscreenElement === frame);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  });

  function leaveImmersive() {
    inImmersive = false;
    dragY = 0;
    pause();
  }

  // ── Keyboard ────────────────────────────────────────────────────────────────
  function onRootKeydown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target as HTMLElement;
    if (el.closest('select, input, textarea')) return;
    const onButton = el.closest('button') !== null;
    switch (e.key) {
      case ' ':
        if (onButton) return; // the button's own activation
        e.preventDefault();
        void toggle();
        return;
      case 'ArrowRight':
      case 'ArrowLeft':
        e.preventDefault();
        void seekTo(time + (e.key === 'ArrowRight' ? 5 : -5));
        return;
      case 'c':
      case 'C':
        e.preventDefault();
        toggleCaptions();
        return;
      case 'f':
      case 'F':
        if (inImmersive || !fullscreenOk) return;
        e.preventDefault();
        void toggleFullscreen();
        return;
      case 'm':
      case 'M':
        e.preventDefault();
        toggleMute();
    }
  }

  // The progress bar owns the arrows, Home, End and the Page keys.
  function onScrubKeydown(e: KeyboardEvent) {
    const target = scrubTarget(e.key, time, total, sorted, chapterIndex);
    if (target === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    void seekTo(target);
  }

  function seekFromPointer(e: PointerEvent) {
    if (!scrubber || total <= 0) return;
    const at = scrubTime(scrubber, e.clientX, total);
    if (at !== undefined) void seekTo(at);
  }
  let scrubbing = false;
  function onScrubDown(e: PointerEvent) {
    if (failed || e.button !== 0) return;
    e.stopPropagation(); // not a swipe
    scrubbing = true;
    try {
      scrubber?.setPointerCapture?.(e.pointerId);
    } catch {
      // A synthetic pointer has nothing to capture.
    }
    seekFromPointer(e);
  }
  const onScrubMove = (e: PointerEvent) => scrubbing && seekFromPointer(e);
  const onScrubUp = () => (scrubbing = false);

  // ── Immersive: lock the page, keep focus inside, Escape and swipe down close ─
  $effect(() => {
    if (!inImmersive || !frame) return;
    const unlock = lockScroll();
    const untrap = trapFocus(frame);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && (e.preventDefault(), leaveImmersive());
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('keydown', esc);
      untrap();
      unlock();
    };
  });

  const swipe = createSwipe(() => inImmersive, (px) => (dragY = px), leaveImmersive);

  onDestroy(() => {
    if (raf) cancelAnimationFrame(raf);
    video?.pause();
    if (current === video) current = null;
  });

  export { play, pause };
  const ids = $props.id();
</script>

<!-- The group takes the keys of everything inside it: a focused control inside the player is the keyboard context. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div {...rest}
  bind:this={root}
  role="group"
  aria-label={title ?? label ?? t().videoPlayer.label}
  aria-busy={busy && !failed ? 'true' : undefined}
  class={['ca-video', className, { 'ca-video--playing': playing, 'ca-video--error': failed }]}
  data-immersive={inImmersive ? '' : undefined}
  style:--ca-video-aspect={ratio}
  onkeydown={chain(rest.onkeydown, onRootKeydown)}
>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={frame}
    class="ca-video__frame"
    data-dragging={dragY > 0 ? '' : undefined} style="--_video-drag:{dragY}px"
    onpointerdown={swipe.down}
    onpointermove={swipe.move}
    onpointerup={swipe.up}
    onpointercancel={swipe.up}
  >
    <!-- svelte-ignore a11y_media_has_caption -->
    <video
      bind:this={video}
      class="ca-video__media"
      src={mediaSrc}
      {poster}
      {loop}
      {muted}
      onvolumechange={onVolumeChange}
      autoplay={autoplayOn}
      playsinline
      preload={started ? 'metadata' : 'none'}
      aria-hidden="true"
      tabindex="-1"
      onplay={onPlay}
      onpause={onPause}
      onended={onEnded}
      onerror={onError}
      onloadstart={() => started && !failed && (busy = true)}
      onwaiting={() => (busy = true)}
      onplaying={() => (busy = false)}
      oncanplay={() => (busy = false)}
      onloadedmetadata={() => {
        readDuration();
        if (playing) applyStart();
        else busy = false;
      }}
      ondurationchange={readDuration}
      ontimeupdate={() => !raf && sync()}
      onseeked={sync}
    ></video>

    <button
      type="button"
      class="ca-video__play"
      aria-label={playing ? t().videoPlayer.pause : t().videoPlayer.play}
      disabled={failed}
      onclick={toggle}
    >
      <span class="ca-video__play-icon" aria-hidden="true">
        {#if busy && !failed}<Spinner size={28} />{:else if playing}<Pause size={28} />{:else}<Play size={28} />{/if}
      </span>
    </button>

    {#if inImmersive}
      <button type="button" class="ca-video__btn ca-video__close" aria-label={t().videoPlayer.close} onclick={leaveImmersive}>
        <X size={20} aria-hidden="true" />
      </button>
    {/if}

    <div class="ca-video__overlay">
      {#if cue}
        <p class="ca-video__cue">{cue.text}</p>
      {/if}
      {#if failed}
        <p id="{ids}-error" class="ca-video__error" role="alert">{t().videoPlayer.error}</p>
      {/if}

      <div class="ca-video__bar">
        {#if chapter}
          <span class="ca-video__chapter-title" aria-hidden="true">{chapter.title}</span>
        {/if}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          bind:this={scrubber}
          class="ca-video__scrub"
          role="slider"
          tabindex="0"
          aria-label={t().videoPlayer.seek}
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={valuetext}
          aria-disabled={failed ? 'true' : undefined}
          onkeydown={onScrubKeydown}
          onpointerdown={onScrubDown}
          onpointermove={onScrubMove}
          onpointerup={onScrubUp}
          onpointercancel={onScrubUp}
        >
          <span class="ca-video__track"><span class="ca-video__fill" style="--_video-fill:{fraction * 100}%"></span></span>
          {#if total > 0}
            {#each sorted as c (c.start)}
              {#if c.start > 0 && c.start < total}
                <span class="ca-video__chapter" style="--_video-chapter-at:{(c.start / total) * 100}%"></span>
              {/if}
            {/each}
          {/if}
        </div>

        <div class="ca-video__row">
          <span class="ca-video__time" aria-hidden="true">{formatTime(time)} / {formatTime(total)}</span>
          <span class="ca-video__spacer"></span>
          <button type="button" class="ca-video__btn ca-video__rate" aria-label={t().videoPlayer.rate(`${speed}x`)} disabled={failed} onclick={cycleRate}>{speed}x</button>
          {#if tracks.length > 0}
            {#if tracks.length > 1}
              <select class="ca-video__lang" aria-label={t().videoPlayer.language} bind:value={lang}>
                {#each tracks as x (x.srclang)}
                  <option value={x.srclang}>{x.label}</option>
                {/each}
              </select>
            {/if}
            <button type="button" class="ca-video__btn ca-video__cc" aria-label={t().videoPlayer.captions} aria-pressed={captions} disabled={failed} onclick={toggleCaptions}>
              <Captions size={20} aria-hidden="true" />
            </button>
          {/if}
          <button type="button" class="ca-video__btn ca-video__mute" aria-label={muted ? t().videoPlayer.unmute : t().videoPlayer.mute} aria-pressed={muted} disabled={failed} onclick={toggleMute}>
            {#if muted}<VolumeX size={20} aria-hidden="true" />{:else}<Volume2 size={20} aria-hidden="true" />{/if}
          </button>
          <VideoExtraControls {video} {volume} {muted} {pip} disabled={failed} onvolume={setVolume} load={() => play()} />
          {#if fullscreenOk && !inImmersive}
            <button type="button" class="ca-video__btn ca-video__full" aria-label={isFullscreen ? t().videoPlayer.exitFullscreen : t().videoPlayer.fullscreen} disabled={failed} onclick={toggleFullscreen}>
              {#if isFullscreen}<Minimize size={20} aria-hidden="true" />{:else}<Maximize size={20} aria-hidden="true" />{/if}
            </button>
          {/if}
        </div>
      </div>
    </div>
  </div>
</div>
