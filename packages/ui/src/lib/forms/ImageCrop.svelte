<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { untrack } from 'svelte';
  import Button from '../components/Button/Button.svelte';
  import Spinner from '../components/Spinner/Spinner.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { imageCrop } from '../i18n/groups/imageCrop.js';
  import { announce } from '../utils/announce.js';
  import { cropPlan, moveFocal, renderCrop, type CropFocal } from './crop.js';
  import { clamp01 } from '../utils/math.js';
  const t = useMessages(imageCrop);

  /**
   * ImageCrop: a frame of a fixed ratio over a picture, dragged or moved with the arrow keys, that writes the
   * covered part as a file (`onconfirm`) or only reports where the frame is (`onkeepfocal`).
   *
   * - `aspect` is the slot the picture is for (`{ w: 16, h: 9 }` or `{ w: 1920, h: 1080 }`: only the ratio counts).
   *   The file is the slot at `longEdge` (1920) times `retina` (2): 3840 x 2160 for 16:9.
   * - `focal` is the frame position, 0 to 1 on each axis (`bind:focal`). It is also what CSS `object-position`
   *   takes, so a saved point can crop at display time (`object-position: ${x * 100}% ${y * 100}%`).
   * - The frame is a `role="slider"`: arrows move it 0.02, Shift+arrow 0.1, and the value text reads
   *   "Focal point 52% x, 50% y".
   * - A picture from another origin needs CORS and `crossorigin="anonymous"`, otherwise the canvas is tainted and
   *   the file cannot be written (`onerror` runs and an alert shows). `data:` and `blob:` URLs and same-origin files work.
   * - The picture box never grows past 55vh, so inside a `Sheet` or `Dialog` the actions stay on screen.
   *
   * Usage:
   *   <ImageCrop src={url} aspect={{ w: 16, h: 9 }} bind:focal onconfirm={(blob) => upload(blob)} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onerror' | 'class' | 'aria-busy'> {
    /** The picture to crop. */
    src: string;
    /** File type to write. @default 'image/jpeg' */
    mime?: 'image/jpeg' | 'image/png';
    /** The slot's width and height: its ratio sets the frame. */
    aspect: { w: number; h: number };
    /** Output scale over the slot. @default 2 */
    retina?: number;
    /** CSS pixels of the slot's long edge before `retina`. @default 1920 */
    longEdge?: number;
    /** JPEG quality, 0 to 1. @default 0.92 */
    quality?: number;
    /** Frame position, 0 to 1 per axis. @default { x: 0.5, y: 0.5 } */
    focal?: CropFocal;
    /** Set `anonymous` for a picture served with CORS from another origin. */
    crossorigin?: 'anonymous' | 'use-credentials';
    /** Describes the picture for assistive tech. The frame is the control, so it is empty by default. */
    alt?: string;
    /** Label of the crop button. Defaults to the localized "Crop". */
    confirmLabel?: string;
    /** Label of the keep button. Defaults to the localized "Keep and use focal point". */
    keepLabel?: string;
    /** The cropped file. */
    onconfirm?: (blob: Blob) => void;
    /** Keep the picture whole and use this focal point (show it with `object-position`). Without this prop the button is not shown. */
    onkeepfocal?: (focal: CropFocal) => void;
    /** The picture did not load, or the canvas could not be written. */
    onerror?: (error: Error) => void;
    /** Extra class on the root. */
    class?: string;
  }

  let {
    src,
    mime = 'image/jpeg',
    aspect,
    retina = 2,
    longEdge,
    quality = 0.92,
    focal = $bindable({ x: 0.5, y: 0.5 }),
    crossorigin,
    alt = '',
    confirmLabel,
    keepLabel,
    onconfirm,
    onkeepfocal,
    onerror,
    class: className = '',
    ...rest
  }: Props = $props();

  let img = $state<HTMLImageElement>();
  let stage = $state<HTMLElement>();
  let size = $state<{ width: number; height: number } | null>(null);
  let failed = $state(false);
  let busy = $state(false);

  // A new picture starts over.
  let lastSrc = untrack(() => src);
  $effect(() => {
    if (src === lastSrc) return;
    lastSrc = src;
    size = null;
    failed = false;
  });

  function loaded() {
    if (!img || img.naturalWidth <= 0) return;
    size = { width: img.naturalWidth, height: img.naturalHeight };
  }
  function broke(message: string) {
    failed = true;
    busy = false;
    onerror?.(new Error(message));
  }
  // A picture that finished before this component ran never fires `load` here.
  $effect(() => {
    if (img?.complete && !size && !failed && img.naturalWidth > 0) loaded();
  });

  const plan = $derived(size ? cropPlan({ src: size, aspect, focal, retina, longEdge }) : null);
  const pct = (n: number, of: number) => `${(n / of) * 100}%`;
  const valuetext = $derived(t().imageCrop.focal(Math.round(focal.x * 100), Math.round(focal.y * 100)));

  const STEP_KEYS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  function onKeydown(e: KeyboardEvent) {
    const d = STEP_KEYS[e.key];
    if (!d || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const n = e.shiftKey ? 5 : 1;
    focal = moveFocal(focal, d[0] * n, d[1] * n);
  }

  // Drag: the pointer's distance in picture pixels over the room the frame has on that axis.
  function onPointerdown(e: PointerEvent) {
    if (!size || !plan || !stage || e.button > 0) return;
    e.preventDefault();
    const box = stage.getBoundingClientRect();
    const roomX = size.width - plan.crop.width;
    const roomY = size.height - plan.crop.height;
    const start = { x: e.clientX, y: e.clientY, focal: { ...focal } };
    const move = (m: PointerEvent) => {
      const dx = ((m.clientX - start.x) / box.width) * (size?.width ?? 0);
      const dy = ((m.clientY - start.y) / box.height) * (size?.height ?? 0);
      focal = {
        x: roomX > 0 ? clamp01(start.focal.x + dx / roomX) : start.focal.x,
        y: roomY > 0 ? clamp01(start.focal.y + dy / roomY) : start.focal.y,
      };
    };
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

  async function confirm() {
    if (!img || !plan || busy || failed) return;
    busy = true;
    try {
      const blob = await renderCrop(img, plan, mime, quality);
      busy = false;
      announce(t().imageCrop.saved, 'polite');
      onconfirm?.(blob);
    } catch (err) {
      broke(err instanceof Error ? err.message : String(err));
    }
  }

  const ready = $derived(Boolean(plan) && !failed);
</script>

<div {...rest} class="ca-crop {className}" aria-busy={!size && !failed ? 'true' : undefined}>
  <div
    bind:this={stage}
    class="ca-crop__stage"
    style:--ca-crop-ratio={size ? size.width / size.height : aspect.w / aspect.h}
  >
    <img
      bind:this={img}
      class="ca-crop__img"
      {src}
      {alt}
      {crossorigin}
      draggable="false"
      onload={loaded}
      onerror={() => broke(t().imageCrop.error)}
    />
    {#if plan && size}
      <div
        class="ca-crop__frame"
        role="slider"
        tabindex="0"
        aria-label={t().imageCrop.frame}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(focal.x * 100)}
        aria-valuetext={valuetext}
        style="--_crop-left:{pct(plan.crop.left, size.width)};--_crop-top:{pct(plan.crop.top, size.height)};--_crop-width:{pct(plan.crop.width, size.width)};--_crop-height:{pct(plan.crop.height, size.height)}"
        onkeydown={onKeydown}
        onpointerdown={onPointerdown}
      ></div>
    {:else if !failed}
      <span class="ca-crop__loading"><Spinner size={20} label={t().imageCrop.loading} /></span>
    {/if}
  </div>

  {#if failed}
    <p class="ca-crop__error" role="alert">{t().imageCrop.error}</p>
  {:else}
    <p class="ca-crop__hint">{t().imageCrop.hint}</p>
  {/if}

  <div class="ca-crop__actions">
    {#if onkeepfocal}
      <Button
        variant="outlined"
        class="ca-crop__keep"
        disabled={!ready}
        onclick={() => onkeepfocal?.({ ...focal })}
      >{keepLabel ?? t().imageCrop.keep}</Button>
    {/if}
    <Button class="ca-crop__confirm" disabled={!ready || busy} loading={busy} onclick={confirm}>
      {confirmLabel ?? t().imageCrop.confirm}
    </Button>
  </div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-crop {
      --ca-crop-shade: oklch(0 0 0);
      display: grid;
      gap: var(--ca-space-3);
      min-inline-size: 0;
    }
    /* The picture box keeps the picture's ratio and never passes 55vh, so the actions stay on screen. */
    .ca-crop__stage {
      position: relative;
      overflow: hidden;
      inline-size: min(100%, calc(var(--ca-vh) * 0.55 * var(--ca-crop-ratio)));
      aspect-ratio: var(--ca-crop-ratio);
      max-block-size: calc(var(--ca-vh) * 0.55);
      margin-inline: auto;
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-raised);
      touch-action: none;
      user-select: none;
    }
    .ca-crop__img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: fill;
      pointer-events: none;
    }
    .ca-crop__frame {
      position: absolute;
      left: var(--_crop-left); top: var(--_crop-top); width: var(--_crop-width); height: var(--_crop-height);
      box-sizing: border-box;
      border: var(--ca-border-width-strong) solid var(--ca-brand-contrast);
      outline: 1px solid var(--ca-brand-fill);
      /* The scrim around the frame is the rest of the picture dimmed. */
      box-shadow: 0 0 0 100vmax color-mix(in oklab, var(--ca-crop-shade) 55%, transparent);
      touch-action: none;
      cursor: move;
    }
    .ca-crop__loading {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
    }
    .ca-crop__hint,
    .ca-crop__error {
      margin: 0;
      font-size: var(--ca-font-size-caption);
    }
    .ca-crop__hint {
      color: var(--ca-text-secondary);
    }
    .ca-crop__error {
      color: var(--ca-semantic-error);
    }
    .ca-crop__actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: var(--ca-space-2);
    }

    @media (forced-colors: active) {
      .ca-crop__frame {
        border-color: Highlight;
        outline-color: CanvasText;
        forced-color-adjust: none;
      }
    }
}
</style>
