<script lang="ts">
  import type { SVGAttributes } from 'svelte/elements';
  import type { GlyphSize } from '../../types.js';
  import { type BrandDefinition, rankGlyphs } from '../../brand-model.js';

  /**
   * BrandMark: the brand's mark as inline SVG, one `<path>` per glyph with `data-role` and `data-order`, and a
   * `mood` that animates it by role from CSS alone (so a server-rendered `mood="printing"` already moves, with no
   * hydration). `prefers-reduced-motion: reduce` turns every animation and transform off.
   *
   *   <BrandMark brand={brand} mood="auto" size={48} label="Acme" />
   *
   * Moods: `printing` blinks the bars one after the other, `scanning` dims the last letter and runs a line down the
   * mark, `breathing` scales the mark by 6%, `pulse` tilts it by 2°. `auto` starts on `printing` and moves to
   * another mood every `interval` ms with ONE timer, paused while the page is hidden. `still` shows the mark at rest.
   */
  type Mood = 'idle' | 'printing' | 'scanning' | 'breathing' | 'pulse';
  /** Other attributes go to the root `<svg>`. */
  interface Props extends Omit<SVGAttributes<SVGSVGElement>, 'class' | 'viewBox' | 'role' | 'aria-label' | 'aria-hidden' | 'focusable' | 'xmlns'> {
    /** The brand from `defineBrand`. */
    brand: BrandDefinition;
    /** @default "idle" */
    mood?: 'auto' | Mood;
    /** Draws the mark at rest whatever the mood. */
    still?: boolean;
    /** Width: `sm` (24px), `md` (32px), `lg` (48px), a number of pixels or a length with its unit. The height follows the mark. @default "md" */
    size?: GlyphSize;
    /** `[min, max]` ms between moods in `auto`. */
    interval?: readonly [number, number];
    /** Accessible name: gives the SVG `role="img"`. Without it the mark is decorative (`aria-hidden`). */
    label?: string;
    class?: string;
  }

  let {
    brand,
    mood = 'idle',
    still = false,
    size = 'md',
    interval = [3000, 5000],
    label,
    class: className = '',
    style,
    ...rest
  }: Props = $props();

  const CYCLE = ['printing', 'scanning', 'breathing', 'pulse'] as const;

  // `auto` starts on a fixed mood so the server and the first client render agree.
  let current = $state<Mood>('printing');
  let shown = $derived<Mood>(still ? 'idle' : mood === 'auto' ? current : mood);
  let glyphs = $derived(rankGlyphs(brand));
  let box = $derived(brand.mark.viewBox.split(' ').map(Number));

  $effect(() => {
    if (mood !== 'auto' || still || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [min, max] = interval;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      timer = setTimeout(() => {
        const others = CYCLE.filter((m) => m !== current);
        current = others[Math.floor(Math.random() * others.length)];
        schedule();
      }, min + Math.random() * (max - min));
    };
    const onVisibility = () => {
      clearTimeout(timer);
      timer = undefined;
      if (!document.hidden) schedule();
    };
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  });
</script>

<svg {...rest}
  class="ca-brand-mark {className}"
  viewBox={brand.mark.viewBox}
  data-size={size}
  style="--ca-brand-mark-size:{+size ? `${size}px` : size};{style ?? ''}"
  data-mood={shown}
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
  focusable="false"
  xmlns="http://www.w3.org/2000/svg"
>
  {#each glyphs as g (g.role + g.order)}
    <path
      class="ca-brand-mark__glyph"
      data-role={g.role}
      data-order={g.order}
      data-tone={g.tone}
      data-last={g.last ? '' : undefined}
      style="--ca-glyph-rank:{g.rank}"
      fill-rule={g.fillRule}
      d={g.d}
    />
  {/each}
  {#if shown === 'scanning'}
    <rect class="ca-brand-mark__scan" x={box[0]} y={box[1]} width={box[2]} height={box[3] * 0.04} />
  {/if}
</svg>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* A word that is not a length falls back to 32px here, instead of filling the container (#2688). */
    @property --ca-brand-mark-size {
      syntax: '<length>';
      inherits: false;
      initial-value: 32px;
    }
    .ca-brand-mark {
      display: inline-block;
      flex-shrink: 0;
      width: var(--ca-brand-mark-size);
      height: auto;
    }
    .ca-brand-mark[data-size='sm'] { width: var(--ca-space-6); }
    .ca-brand-mark[data-size='lg'] { width: var(--ca-space-12); }
    .ca-brand-mark__glyph[data-tone="ink"] { fill: var(--ca-text-primary); }
    .ca-brand-mark__glyph[data-tone="spark"] { fill: var(--ca-brand-main); }
    .ca-brand-mark__scan {
      fill: var(--ca-brand-main);
      transform-box: view-box;
    }
    @media (prefers-reduced-motion: no-preference) {
      .ca-brand-mark[data-mood="printing"] .ca-brand-mark__glyph[data-role="bar"] {
        animation: ca-brand-blink var(--ca-brand-mark-glyph-duration, 1s) var(--ca-brand-mark-glyph-ease, ease-in-out) infinite alternate;
        animation-delay: calc(var(--ca-glyph-rank) * var(--ca-brand-mark-glyph-delay, 150ms));
      }
      .ca-brand-mark[data-mood="scanning"] .ca-brand-mark__glyph[data-role="letter"][data-last] {
        opacity: var(--ca-brand-mark-idle-opacity, 0.4);
      }
      .ca-brand-mark[data-mood="scanning"] .ca-brand-mark__scan {
        animation: ca-brand-scan var(--ca-brand-mark-scan-duration, 1s) linear infinite;
      }
      .ca-brand-mark[data-mood="breathing"] {
        animation: ca-brand-breathe var(--ca-brand-mark-breathe-duration, 700ms) var(--ca-brand-mark-ease, ease-in-out) infinite alternate;
      }
      .ca-brand-mark[data-mood="pulse"] {
        animation: ca-brand-pulse var(--ca-brand-mark-breathe-duration, 700ms) var(--ca-brand-mark-ease, ease-in-out) infinite alternate;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-brand-mark__scan { display: none; }
    }
    @keyframes ca-brand-blink { from { opacity: 1; } to { opacity: 0.25; } }
    @keyframes ca-brand-scan { from { transform: translateY(0); } to { transform: translateY(96%); } }
    @keyframes ca-brand-breathe { to { transform: scale(1.06); } }
    @keyframes ca-brand-pulse { to { transform: rotate(-2deg); } }
}
</style>
