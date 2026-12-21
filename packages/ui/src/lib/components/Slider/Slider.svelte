<script lang="ts">
  import { chain } from '../../utils/chain.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { slider } from '../../i18n/groups/slider.js';
  import { cueFor, soundBus, type SoundProp } from '../../utils/sound-bus.js';
  const t = useMessages(slider);

  /**
   * Slider — single or range value input.
   *
   * Single value (most common):
   *   <Slider bind:value={volume} min={0} max={100} />
   *
   * Range (two thumbs):
   *   <Slider bind:values={range} min={0} max={100} />
   *
   * `value` and `values` are independent — use one or the other.
   * `onchange` always receives the normalized array (length 1 or 2).
   */

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'onchange' | 'role'> {
    /** `sm`: a 6px control and track and a 16px thumb, for a dense form. The touch target stays 44px under a coarse pointer. @default 'md' */
    size?:     'sm' | 'md';
    /** Single-value mode — binds a plain number. */
    value?:    number;
    /** Range mode — binds a [min, max] tuple. */
    values?:   [number, number];
    min?:      number;
    max?:      number;
    step?:     number;
    disabled?: boolean;
    class?:    string;
    /** Accessible name of the thumb(s). Without it a thumb is announced as "Value 40". A range appends "minimum"/"maximum". */
    label?:    string;
    /** Range mode, a thumb dragged onto the other: `'swap'` (default) hands the drag to the other thumb, `'stop'` holds it against the other, so the range never flips. */
    crossing?: 'swap' | 'stop';
    /** Called on change. Always receives array regardless of single/range mode. */
    onchange?: (value: number[]) => void;
    /** Plays `tick` for each step the user crosses (a cue name replaces it). Needs `@codeatlasdev/ui/sound`. */
    sound?:    SoundProp;
  }

  let {
    value    = $bindable<number | undefined>(undefined),
    values   = $bindable<[number, number] | undefined>(undefined),
    min      = 0,
    size     = 'md',
    max      = 100,
    step     = 1,
    disabled = false,
    class: className = '',
    label,
    onchange,
    sound,
    crossing = 'swap',
    ...rest
  }: Props = $props();

  /** Snap to the nearest `step` from `min`, clamped, without float drift (0.1 steps etc.). */
  function snap(v: number): number {
    const s = step > 0 ? step : 1;
    const decimals = (String(s).split('.')[1] ?? '').length;
    const snapped = min + Math.round((v - min) / s) * s;
    return Math.min(max, Math.max(min, Number(snapped.toFixed(decimals))));
  }

  // Normalise to an array: one thumb per entry, whichever binding the consumer uses.
  const internal = $derived.by<number[]>(() => {
    const raw = values !== undefined ? values : value !== undefined ? [value] : [Math.round((min + max) / 2)];
    return raw.map(snap);
  });

  function commit(next: number[]) {
    if (next.length === internal.length && next.every((n, i) => n === internal[i])) return;
    if (values !== undefined) values = [next[0], next[1] ?? values[1]];
    else value = next[0];
    const cue = cueFor(sound, 'tick');
    if (cue) soundBus.emit(cue);
    onchange?.(next);
  }

  /** Set thumb `i` to `v`; thumbs keep their order (a thumb pushed past its neighbour swaps with it, or stops at it with `crossing="stop"`). */
  function setThumb(i: number, v: number): number {
    const next = [...internal];
    const target = snap(v);
    next[i] = target;
    if (crossing === 'stop') {
      next[i] = Math.min(next[i + 1] ?? Infinity, Math.max(next[i - 1] ?? -Infinity, target));
      commit(next);
      return i;
    }
    let idx = i;
    // Dragging past a neighbour swaps them, so the active thumb index follows the value.
    while (idx > 0 && next[idx] < next[idx - 1]) {
      [next[idx], next[idx - 1]] = [next[idx - 1], next[idx]];
      idx -= 1;
    }
    while (idx < next.length - 1 && next[idx] > next[idx + 1]) {
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      idx += 1;
    }
    commit(next);
    return idx;
  }

  let root = $state<HTMLElement>();
  let thumbEls = $state<HTMLElement[]>([]);
  let active = $state<number | null>(null);

  const span = $derived(max - min || 1);
  const pct = (v: number) => ((v - min) / span) * 100;

  // The thumb is centred on its value but kept inside the track: positions live on a scale
  // inset by half a thumb on both ends.
  let inset = $state(0);
  function measure() {
    const thumb = thumbEls[0];
    if (root && thumb && root.offsetWidth > 0) inset = (thumb.offsetWidth / 2 / root.offsetWidth) * 100;
  }
  $effect(() => {
    void internal.length;
    if (!root) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  });
  const pos = (v: number) => inset + (pct(v) * (100 - 2 * inset)) / 100;

  const rangeStart = $derived(internal.length > 1 ? pos(Math.min(...internal)) : 0);
  const rangeEnd = $derived(100 - pos(Math.max(...internal)));

  function valueAt(clientX: number) {
    const r = root!.getBoundingClientRect();
    const ratio = r.width > 0 ? (clientX - r.left) / r.width : 0;
    return min + Math.min(1, Math.max(0, ratio)) * (max - min);
  }

  function closestThumb(clientX: number) {
    let best = 0;
    let dist = Infinity;
    thumbEls.forEach((el, i) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const centre = (r.left + r.right) / 2;
      const d = Math.abs(clientX - centre);
      // Thumbs on one spot: a press to the right of them takes the later thumb, so the pair can still be pulled apart.
      if (d < dist || (d === dist && clientX > centre)) {
        dist = d;
        best = i;
      }
    });
    return best;
  }

  function onpointerdown(e: PointerEvent) {
    if (disabled || e.button !== 0 || !root) return;
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    active = setThumb(closestThumb(e.clientX), valueAt(e.clientX));
    thumbEls[active]?.focus();
  }

  function onpointermove(e: PointerEvent) {
    if (active === null || disabled) return;
    active = setThumb(active, valueAt(e.clientX));
    thumbEls[active]?.focus();
  }

  function endDrag(e: PointerEvent) {
    if (root?.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
    active = null;
  }

  function onkeydown(e: KeyboardEvent, i: number) {
    if (disabled || e.altKey || e.ctrlKey) return;
    const rtl = root ? getComputedStyle(root).direction === 'rtl' : false;
    const s = step > 0 ? step : 1;
    const cur = internal[i];
    let next: number;
    switch (e.key) {
      case 'ArrowRight': next = cur + (rtl ? -s : s); break;
      case 'ArrowUp': next = cur + s; break;
      case 'ArrowLeft': next = cur + (rtl ? s : -s); break;
      case 'ArrowDown': next = cur - s; break;
      case 'PageUp': next = cur + s * 10; break;
      case 'PageDown': next = cur - s * 10; break;
      case 'Home': next = min; break;
      case 'End': next = max; break;
      default: return;
    }
    e.preventDefault();
    const idx = setThumb(i, next);
    if (idx !== i) thumbEls[idx]?.focus();
  }
</script>

<div {...rest}
  bind:this={root}
  role="group"
  class={['ca-slider', className, { 'ca-slider--sm': size === 'sm' }]}
  data-orientation="horizontal"
  data-disabled={disabled ? '' : undefined}
  onpointerdown={chain(rest.onpointerdown, onpointerdown)}
  onpointermove={chain(rest.onpointermove, onpointermove)}
  onpointerup={chain(rest.onpointerup, endDrag)}
  onpointercancel={chain(rest.onpointercancel, endDrag)}
>
  <div class="ca-slider__track">
    <span
      class="ca-slider__range"
      data-orientation="horizontal"
      data-disabled={disabled ? '' : undefined}
      style="--_slider-start:{rangeStart}%;--_slider-end:{rangeEnd}%"
    ></span>
  </div>
  {#each internal as v, i (i)}
    <span
      bind:this={thumbEls[i]}
      role="slider"
      tabindex={disabled ? -1 : 0}
      class="ca-slider__thumb"
      aria-label={label ? (internal.length > 1 ? `${label} ${i === 0 ? t().slider.minimum : t().slider.maximum}` : label) : t().slider.value(v)}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={v}
      aria-disabled={disabled ? 'true' : 'false'}
      aria-orientation="horizontal"
      data-value={v}
      data-orientation="horizontal"
      data-active={active === i ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      style="--_slider-pos:{pos(v)}%"
      onkeydown={(e) => onkeydown(e, i)}
    ></span>
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-slider) {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
      height: var(--ca-slider-height, var(--ca-space-5));
      cursor: pointer;
      touch-action: none;
      user-select: none;
    }

    /* Disabled from tokens, not opacity: track, range and thumb keep a defined contrast. */
    :global(.ca-slider[data-disabled]) {
      cursor: not-allowed;
    }
    :global(.ca-slider[data-disabled] .ca-slider__range) {
      background: var(--ca-text-disabled);
    }
    :global(.ca-slider[data-disabled] .ca-slider__thumb) {
      border-color: var(--ca-text-disabled);
      box-shadow: none;
      cursor: not-allowed;
    }

    .ca-slider__track {
      position: relative;
      flex: 1;
      height: var(--ca-slider-track-height, var(--ca-space-1));
      background: var(--ca-outline-default);
      border-radius: var(--ca-radius-pill);
    }

    :global(.ca-slider__range) {
      position: absolute;
      inset: 0 var(--_slider-end) 0 var(--_slider-start);
      background: var(--ca-state-indicator);
      border-radius: var(--ca-radius-pill);
    }

    :global(.ca-slider__thumb) {
      position: absolute;
      left: var(--_slider-pos);
      translate: -50% 0;
      width: var(--ca-slider-thumb-size, var(--ca-space-5));
      height: var(--ca-slider-thumb-size, var(--ca-space-5));
      border-radius: 50%;
      background: var(--ca-surface-overlay);
      border: var(--ca-border-width-strong) solid var(--ca-state-indicator);
      box-shadow: var(--ca-shadow-sm);
      cursor: grab;
      --ca-focus-offset: var(--ca-space-0-5);
      transition:
        box-shadow var(--ca-paint-fast) var(--ca-ease-standard),
        transform  var(--ca-duration-fast) var(--ca-ease-standard);
    }

    /* Compact (#704): a 6px control and track, a 16px thumb. */
    :global(.ca-slider--sm) {
      --ca-slider-height: calc(var(--ca-space-1) + var(--ca-space-0-5));
      --ca-slider-track-height: calc(var(--ca-space-1) + var(--ca-space-0-5));
      --ca-slider-thumb-size: var(--ca-space-4);
    }
    /* A touch target never shrinks with the visual: the thumb's hit area is at least --ca-touch-target. */
    @media (pointer: coarse) {
      :global(.ca-slider__thumb::after) {
        content: "";
        position: absolute;
        inset: 50% auto auto 50%;
        width: max(100%, var(--ca-touch-target));
        height: max(100%, var(--ca-touch-target));
        translate: -50% -50%;
      }
    }

    :global(.ca-slider__thumb:hover) {
      box-shadow: var(--ca-shadow-md), 0 0 0 var(--ca-space-1) color-mix(in oklab, var(--ca-brand-main) 16%, transparent);
      transform: scale(1.1);
    }

    :global(.ca-slider__thumb:active) {
      cursor: grabbing;
      transform: scale(1.15);
    }
}
</style>
