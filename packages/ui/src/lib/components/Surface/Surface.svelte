<script lang="ts">
  /**
   * Surface — the one painted container every card, panel and sheet is built on. Its axes are
   * orthogonal: `elevation` (shadow + depth), `material` (what it is made of), `tone`, `variant`,
   * `radius`. Each one is a `data-*` attribute read by a single `.ca-surface` rule (no inline style).
   *
   * `material="auto"` (the default) follows the theme (`<html data-style>`: solid is opaque paper, flat,
   * outlined, tonal... each paint their own; glass and frosted blur). Leave it unset; the explicit
   * materials (`solid | frosted | glass | liquid`) look the same under every style, to pin one surface.
   *
   *   <Surface elevation={2} tone="brand" p="4">…</Surface>
   *   <Surface as="section" elevation={4} interactive>…</Surface>
   */
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import LiquidGlass from '../LiquidGlass/LiquidGlass.svelte';
  import { GLASS_OPTICS, type Thickness } from '../../tokens/materials.js';
  import { layoutAttrs, type LayoutProps } from '../Layout/layout.js';

  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class'>, Pick<LayoutProps, 'p' | 'px' | 'py'> {
    /** Element to render. Cards with an `href` render `a` through `Card`. */
    as?: string;
    /** The button's type, with `as="button"`. */
    type?: 'button' | 'submit' | 'reset';
    /** Depth 0–5: drop shadow, and the blur/fill tier of the material (0 flat, 3 regular, 5 chrome). */
    elevation?: 0 | 1 | 2 | 3 | 4 | 5;
    /** `auto` follows `<html data-style>`; `solid`, `frosted`, `glass` and `liquid` are absolute. `liquid` adds the SVG refraction layer. */
    material?: 'auto' | 'solid' | 'frosted' | 'glass' | 'liquid';
    /** Semantic tint over the fill (and the outline color of `variant="outlined"`). */
    tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'error' | 'info';
    /** `filled` (default), `outlined` (edge, no fill) or `ghost` (no fill, no edge). */
    variant?: 'filled' | 'outlined' | 'ghost';
    /** Corner radius; omit for the large radius. */
    radius?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'pill';
    /** Hover, press and focus-visible states and a pointer cursor. Give it a role and a name if it is not a link or button. */
    interactive?: boolean;
    /** Brand halo behind the surface. */
    glow?: boolean;
    /** Paper grain: a multiplied noise overlay. `'animated'` shifts it (still under reduced motion). Strength: `--ca-grain-opacity`. */
    grain?: boolean | 'animated';
    class?: string;
    children?: Snippet;
  }

  let {
    as = 'div',
    elevation = 1,
    material = 'auto',
    tone = 'neutral',
    variant = 'filled',
    radius,
    interactive = false,
    glow = false,
    grain = false,
    p, px, py,
    class: className = '',
    children,
    ...rest
  }: Props = $props();

  const TIER: Thickness[] = ['ultra-thin', 'ultra-thin', 'thin', 'regular', 'thick', 'chrome'];
</script>

<svelte:element
  this={as}
  class="ca-surface {className}"
  data-elevation={elevation}
  data-material={material}
  data-tone={tone}
  data-variant={variant}
  data-radius={radius}
  data-interactive={interactive ? '' : undefined}
  data-glow={glow ? '' : undefined}
  data-grain={grain === 'animated' ? 'animated' : grain ? '' : undefined}
  {...rest}
  {...layoutAttrs({ p, px, py })}
>
  {#if material === 'liquid'}
    <LiquidGlass optics={GLASS_OPTICS[TIER[elevation]]} />
  {/if}
  {@render children?.()}
</svelte:element>
