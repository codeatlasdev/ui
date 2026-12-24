<script lang="ts">
  // Opt-in mobile header for a page that carries its own large title (the page's `<h1>`): pass it as
  // `AppShellLayout`'s `mobileHeader` snippet. At the top of the page the bar shows no title and no hairline; as the
  // page scrolls the title leaves the page and arrives in the bar, which gains a hairline and the chrome blur
  // (`data-ca-blur-layer`, so the theme's `data-style` and `prefers-reduced-transparency` decide whether it blurs).
  // `--ca-title-progress` (0 at the top, 1 once the `<h1>` has scrolled out of the content region) is set on the bar
  // for your own styling. A page without an `<h1>` keeps the title in the bar, as a plain `MobileHeader` does.
  //
  //   {#snippet header()}<LargeTitleHeader title={label} leading={brand} />{/snippet}
  //   <AppShellLayout mobileHeader={header} … />
  import type { HTMLAttributes } from 'svelte/elements';
  import { getContext, tick, type Snippet } from 'svelte';
  import MobileHeader from './MobileHeader.svelte';
  import { clamp01 } from '../../utils/math.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class'> {
    class?: string;
    /** The bar's title: the page's name, shown in the bar once the `<h1>` has left the screen. */
    title: string;
    /** Your own title markup, in place of `title`. */ titleSlot?: Snippet;
    /** The bar's `titleAlign` (`MobileHeader`). */
    titleAlign?: 'start' | 'center';
    /** Brand mark before the title. */
    leading?: Snippet;
    /** Actions at the end of the bar. */ trailing?: Snippet;
    /** Current path, to look for the new page's `<h1>`; defaults to the one of the enclosing `AppShellLayout`. */
    pathname?: string;
  }

  let { class: className = '', title, titleSlot, titleAlign, leading, trailing, pathname, style, ...rest }: Props = $props();
  const shell = getContext<{ pathname: string } | undefined>('appshell');
  const path = $derived(pathname ?? shell?.pathname);

  /** Scroll distance after which the bar is fully on when the page has no `<h1>` (one bar height). */
  const FALLBACK = 48;

  let root = $state<HTMLElement | null>(null);
  let progress = $state(0);
  let hasH1 = $state(false);

  /** The nearest ancestor that scrolls (the content region, a page that scrolls itself), else the document. */
  function scrollerOf(el: Element): Element | null {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if (o === 'auto' || o === 'scroll') return p;
    }
    return document.scrollingElement;
  }

  function read(h1: Element | null, scroller: Element | null) {
    hasH1 = !!h1;
    if (!scroller) return void (progress = 0);
    if (!h1) return void (progress = clamp01(scroller.scrollTop / FALLBACK));
    // Where the title ends, from the top of the scrolled content: past it the title is off the page. The document's
    // box starts `scrollTop` above the viewport, so its scrolled content starts at the viewport's top.
    const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
    const end = h1.getBoundingClientRect().bottom - top + scroller.scrollTop;
    progress = end > 0 ? clamp01(scroller.scrollTop / end) : 1;
  }

  $effect(() => {
    void path;
    const shellEl = root?.closest('.ca-shell');
    const content = shellEl?.querySelector<HTMLElement>('.ca-shell__content');
    if (!shellEl || !content) return;
    let live = true;
    const h1 = () => content.querySelector('h1');
    // With `scroll="document"` the page scrolls the document, not the content region.
    const region = shellEl.matches('[data-ca-scroll="document"]') ? document.scrollingElement : content;
    const sync = () => {
      const title1 = h1();
      read(title1, title1 ? scrollerOf(title1) : region);
    };
    // Scroll does not bubble: a capture listener sees the content region, a page that scrolls itself and the
    // document (whose scroll event targets `document`).
    const onScroll = (e: Event) => {
      const el = e.target === document ? document.scrollingElement : e.target;
      const title1 = h1();
      if (el instanceof Element && (title1 ? el.contains(title1) : el === region)) read(title1, el);
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    // The new page renders after the path changes.
    tick().then(() => live && sync());
    return () => {
      live = false;
      document.removeEventListener('scroll', onScroll, { capture: true });
    };
  });

  // The title is in the bar once it has left the page; a page without an `<h1>` never had a large one.
  const shown = $derived(!hasH1 || progress >= 1);
</script>

<div {...rest}
  class="ca-large-title {className}"
  bind:this={root}
  style="--ca-title-progress: {progress};{style ?? ''}"
  data-title={shown ? 'shown' : 'hidden'}
  data-ca-blur-layer={progress > 0 ? 'chrome' : undefined}
>
  <MobileHeader class="ca-large-title__bar" {title} {titleSlot} {titleAlign} {leading} {trailing} />
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Takes the header slot of the shell and paints the bar: opaque at the top (the status bar takes its tint from it),
       the chrome glass tint once scrolled. The blur layer (`::before`) is the surface.css role on this element. */
    .ca-large-title {
      position: relative;
      z-index: var(--ca-z-sticky);
      flex: 1;
      min-width: 0;
      background-color: color-mix(in oklab, var(--ca-glass-tint-chrome) calc(var(--ca-title-progress) * 100%), var(--ca-chrome-surface));
      box-shadow: inset 0 calc(var(--ca-border-width) * -1) 0 color-mix(in oklab, var(--ca-outline-subtle) calc(var(--ca-title-progress) * 100%), transparent);
    }
    /* The bar itself draws neither fill nor hairline: both follow the scroll. */
    .ca-large-title :global(.ca-large-title__bar.ca-large-title__bar) {
      background-color: transparent;
      box-shadow: none;
    }
    .ca-large-title[data-title='hidden'] :global(.ca-mobile-header__title) {
      visibility: hidden;
    }
    .ca-large-title :global(.ca-mobile-header__title) {
      transition: opacity var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-large-title[data-title='hidden'] :global(.ca-mobile-header__title) {
      opacity: 0;
    }

    @media (prefers-reduced-transparency: reduce) {
      .ca-large-title { background-color: var(--ca-glass-tint-solid); }
    }
    @media (forced-colors: active) {
      .ca-large-title { background-color: Canvas; }
    }
}
</style>
