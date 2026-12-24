<script lang="ts" module>
  /** The scenes of `EmptyScene`, by subject. */
  export const EMPTY_SCENES = [
    'list',
    'search',
    'inbox',
    'calendar',
    'chat',
    'chart',
    'file',
    'error',
    'offline',
    'permission',
  ] as const;
  export type EmptySceneName = (typeof EMPTY_SCENES)[number];
</script>

<script lang="ts">
  /**
   * EmptyScene: a small line drawing for an empty state, by subject, drawn only with theme tokens (light,
   * dark and every preset, no file). Decorative by default; `label` makes it an image. It fills the width of
   * its parent as a square (`EmptyState` sizes it); the accent settles into place once, not when `still`
   * and under `prefers-reduced-motion`.
   *
   *   <EmptyScene name="search" />
   */
  import type { SVGAttributes } from 'svelte/elements';

  interface Props extends Omit<SVGAttributes<SVGSVGElement>, 'class' | 'children'> {
    name: EmptySceneName;
    /** Names the drawing and makes it an image; without it the drawing is hidden from assistive tech. */
    label?: string;
    /** No movement at all, e.g. inside a list or a table. */
    still?: boolean;
    class?: string;
  }

  let { name, label, still = false, class: className = '', ...rest }: Props = $props();
</script>

<svg
  {...rest}
  class="ca-empty-scene {className}"
  data-scene={name}
  data-still={still ? '' : undefined}
  viewBox="0 0 120 120"
  fill="none"
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
  focusable="false"
>
  {#if name === 'list'}
    <rect class="f s" x="22" y="20" width="76" height="22" rx="6" />
    <rect class="f s" x="22" y="49" width="76" height="22" rx="6" />
    <rect class="f s" x="22" y="78" width="76" height="22" rx="6" />
    <path class="s" d="M47 28h34M47 34h20M47 57h34M47 63h20M47 86h34M47 92h20" />
    <g class="float"><circle class="a" cx="35" cy="31" r="5" /><circle class="a" cx="35" cy="60" r="5" /><circle class="a" cx="35" cy="89" r="5" /></g>
  {:else if name === 'search'}
    <path class="s" d="M38 46h28M38 58h16" />
    <circle class="s" cx="52" cy="52" r="28" />
    <path class="s w" d="M72 72l22 22" />
    <g class="float"><circle class="a" cx="96" cy="28" r="6" /><circle class="a" cx="26" cy="94" r="4" /></g>
  {:else if name === 'inbox'}
    <path class="f s" d="M20 72l12-34h56l12 34v22a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" />
    <path class="s" d="M20 72h28a12 12 0 0 0 24 0h28" />
    <g class="float"><circle class="a" cx="60" cy="24" r="6" /><circle class="a" cx="34" cy="26" r="3" /><circle class="a" cx="86" cy="28" r="3" /></g>
  {:else if name === 'calendar'}
    <rect class="f s" x="22" y="28" width="76" height="72" rx="8" />
    <path class="s" d="M22 46h76M42 20v14M78 20v14" />
    <path class="s w" d="M38 62h.01M60 62h.01M82 62h.01M38 80h.01M60 80h.01" />
    <g class="float"><circle class="a" cx="82" cy="80" r="7" /></g>
  {:else if name === 'chat'}
    <rect class="f s" x="20" y="24" width="60" height="38" rx="8" />
    <path class="s" d="M32 38h36M32 48h22M34 62v10l12-10" />
    <rect class="f s" x="46" y="68" width="56" height="30" rx="8" />
    <g class="float"><circle class="a" cx="62" cy="83" r="3.5" /><circle class="a" cx="74" cy="83" r="3.5" /><circle class="a" cx="86" cy="83" r="3.5" /></g>
  {:else if name === 'chart'}
    <path class="s" d="M24 22v76h74" />
    <rect class="f s" x="36" y="64" width="12" height="34" rx="3" />
    <rect class="f s" x="56" y="48" width="12" height="50" rx="3" />
    <rect class="f s" x="76" y="74" width="12" height="24" rx="3" />
    <path class="s d" d="M30 50l24-16 20 8 22-18" />
    <g class="float"><circle class="a" cx="96" cy="24" r="6" /></g>
  {:else if name === 'file'}
    <path class="f s" d="M34 18h36l20 20v58a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V24a6 6 0 0 1 6-6z" />
    <path class="s" d="M70 18v20h20M40 58h40M40 70h40M40 82h24" />
    <g class="float"><circle class="a" cx="88" cy="90" r="8" /></g>
  {:else if name === 'error'}
    <path class="f s" d="M60 20L102 94H18z" />
    <path class="s w" d="M60 48v20M60 80h.01" />
    <g class="float"><circle class="a" cx="100" cy="30" r="5" /><circle class="a" cx="22" cy="40" r="3" /></g>
  {:else if name === 'offline'}
    <path class="f s" d="M38 86a16 16 0 0 1-2-32 24 24 0 0 1 46-6 18 18 0 0 1 4 38z" />
    <path class="s w" d="M28 28l64 66" />
    <g class="float"><circle class="a" cx="98" cy="30" r="5" /><circle class="a" cx="24" cy="86" r="3" /></g>
  {:else if name === 'permission'}
    <rect class="f s" x="30" y="52" width="60" height="44" rx="8" />
    <path class="s" d="M42 52V40a18 18 0 0 1 36 0v12M60 72v10" />
    <g class="float"><circle class="a" cx="60" cy="70" r="6" /></g>
  {/if}
</svg>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-empty-scene {
      --ca-scene-accent: var(--ca-brand-main);
      display: block;
      inline-size: 100%;
      block-size: auto;
      aspect-ratio: 1;
      overflow: visible;
    }
    .ca-empty-scene[data-scene="error"] { --ca-scene-accent: var(--ca-semantic-error); }
    /* Every line is the control edge, the token held at 3:1 on every surface in every preset (WCAG 1.4.11). */
    .ca-empty-scene .s {
      stroke: var(--ca-outline-control);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .ca-empty-scene .w { stroke-width: 5; }
    .ca-empty-scene .d { stroke-dasharray: 3 5; }
    .ca-empty-scene .f { fill: var(--ca-surface-raised); }
    .ca-empty-scene .a { fill: color-mix(in oklab, var(--ca-scene-accent) 38%, transparent); }
    /* Once, then still: the accent settles a few units into place. Transform only. */
    .ca-empty-scene .float {
      transform-box: fill-box;
      transform-origin: center;
      animation: ca-empty-scene-float var(--ca-empty-scene-duration, 1.2s) var(--ca-empty-scene-ease, ease-out) both;
    }
    .ca-empty-scene[data-still] .float { animation: none; }
    @keyframes ca-empty-scene-float {
      from { transform: translateY(-4px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-empty-scene .float { animation: none; }
    }
    @media (forced-colors: active) {
      .ca-empty-scene .s { stroke: CanvasText; }
      .ca-empty-scene .f { fill: Canvas; }
      .ca-empty-scene .a { fill: Highlight; }
    }
}
</style>
