<script lang="ts">
  /**
   * Section — a page band with the fluid vertical rhythm (`--ca-section-gap`). A real `<section>`:
   * give it an accessible name (`aria-labelledby`) when it is a landmark worth navigating to.
   *
   *   <Section size="2" aria-labelledby="pricing">…</Section>
   *
   * `lazy` is for a long page: the browser skips the layout and paint of a section far below the fold
   * (`content-visibility: auto`) and reserves an estimate of its height (`sm` 400px, `md` 600px, `lg`
   * 900px; `true` is `md`) until it has rendered once, then remembers the real one, so the scroll bar does
   * not jump. The content stays in the document: find-in-page, anchors and screen readers still reach it.
   * Never on the first screen, and never on a section a link jumps into without a height to anchor to.
   */
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { layoutAttrs, type LayoutProps } from '../Layout/layout.js';

  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class'>, Pick<LayoutProps, 'px' | 'py'> {
    /** Vertical padding: 1 compact, 2 default (the section rhythm), 3 airy. A `py` token overrides it. */
    size?: '1' | '2' | '3';
    /** Skip the work of a section that is off screen. Never on the first screen. */
    lazy?: boolean | 'sm' | 'md' | 'lg';
    /** Element to render. */
    as?: string;
    class?: string;
    children?: Snippet;
  }

  let { as = 'section', size = '2', px, py, lazy = false, class: className = '', children, ...rest }: Props = $props();
</script>

<svelte:element
  this={as}
  class="ca-layout-section {className}"
  data-size={size}
  data-lazy={lazy ? (lazy === true ? 'md' : lazy) : undefined}
  {...rest}
  {...layoutAttrs({ px, py })}
>
  {@render children?.()}
</svelte:element>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-layout-section { box-sizing: border-box; }
    /* #1015: off screen it costs nothing; `auto` keeps the real height once seen. */
    .ca-layout-section[data-lazy] {
      content-visibility: auto;
      contain-intrinsic-block-size: auto var(--ca-section-intrinsic-size, calc(var(--ca-space-unit) * 150));
    }
    .ca-layout-section[data-lazy="sm"] { --ca-section-intrinsic-size: calc(var(--ca-space-unit) * 100); }
    .ca-layout-section[data-lazy="lg"] { --ca-section-intrinsic-size: calc(var(--ca-space-unit) * 225); }
    /* The page rhythm is the default; a py token (layer ca.utilities, which this layer outranks) replaces it. */
    .ca-layout-section:not([data-py], [data-sm-py], [data-md-py], [data-lg-py], [data-xl-py]) {
      padding-block: var(--ca-section-gap);
    }
    .ca-layout-section[data-size="1"]:not([data-py], [data-sm-py], [data-md-py], [data-lg-py], [data-xl-py]) {
      padding-block: calc(var(--ca-section-gap) / 2);
    }
    .ca-layout-section[data-size="3"]:not([data-py], [data-sm-py], [data-md-py], [data-lg-py], [data-xl-py]) {
      padding-block: calc(var(--ca-section-gap) * 1.5);
    }
}
</style>
