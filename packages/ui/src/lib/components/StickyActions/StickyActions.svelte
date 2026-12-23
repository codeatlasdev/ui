<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { getContext, type Snippet } from 'svelte';
  import { keyboardAware } from '../../actions/keyboard-aware.svelte.js';
  import { barInsets, fixedBar } from '../../stores/bar-insets.svelte.js';
  import './sticky-actions-layout.css';

  /**
   * StickyActions: primary action bar for a form.
   *
   * Sticks to the bottom of the scrolling container (`position: sticky; bottom: 0`) with
   * glass chrome, honoring `--ca-safe-bottom` and the virtual keyboard
   * (`keyboardAware`). It registers on the bottom edge (`fixedBar`): a toast or a corner character stacks above it,
   * and it rests above a fixed `BottomNav` when its scroller reaches under it (`--ca-sticky-clear`, written from the
   * bar insets). On a desktop layout (from 900px, or what the
   * shell's `mobileBreakpoint` says) it becomes an inline row with no chrome.
   *
   * Usage:
   *   <StickyActions show={dirty}>
   *     <Button variant="ghost">Cancel</Button>
   *     <Button variant="filled">Save</Button>
   *   </StickyActions>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> {
    /** Bar buttons. */
    children: Snippet;
    /** `'end'` packs the buttons to the right; `'stretch'` stretches them (full width) on touch screens. */
    align?: 'end' | 'stretch';
    /** Renders the bar only while there is something to confirm (e.g. a dirty form). */
    show?: boolean;
    class?: string;
  }

  let { children, align = 'end', show = true, class: className = '', ...rest }: Props = $props();

  const shell = getContext<{ layout?: string } | undefined>('appshell');

  /** What the bar can bleed over: the narrower side between its parent's content and the scroller, or the page scrolls sideways (#2728). */
  function gutter(parent: HTMLElement, scroller: HTMLElement | null) {
    const cs = getComputedStyle(parent);
    const inset = (side: 'Left' | 'Right') => (Number.parseFloat(cs[`border${side}Width`]) || 0) + (Number.parseFloat(cs[`padding${side}`]) || 0);
    const box = parent.getBoundingClientRect();
    const from = scroller ? scroller.getBoundingClientRect().left + scroller.clientLeft : 0;
    const to = from + (scroller ?? document.documentElement).clientWidth;
    return Math.max(0, Math.floor(Math.min(box.left + inset('Left') - from, to - box.right + inset('Right'))));
  }

  /** The part of the scroller that fixed bars cover: the bar sticks above it, not at the scroller's own edge. A modal layer covers the bars instead. */
  function clear(el: HTMLElement) {
    const reserved = barInsets.bottom;
    let scroller: HTMLElement | null = null;
    const update = () => {
      let host = el.parentElement;
      while (host && host !== document.body && !/auto|scroll|hidden|overlay/.test(getComputedStyle(host).overflowY)) host = host.parentElement;
      const box = host && host !== document.body ? host : null;
      const page = document.documentElement;
      const vh = page.clientHeight;
      // A box that holds all its content while the window scrolls is not the scroller: it grew with the page (#2293).
      const grown = !!box && box.scrollHeight <= box.clientHeight + 1 && page.scrollHeight > vh;
      scroller = grown ? null : box;
      const covered = el.closest('dialog, [popover]') ? 0 : Math.max(0, (scroller ? scroller.getBoundingClientRect().bottom : vh) - (vh - reserved));
      // A sticky box stops at its scroller's padding: a page's bottom padding left the list showing under the bar (#2419).
      const pad = scroller ? Number.parseFloat(getComputedStyle(scroller).paddingBottom) || 0 : 0;
      el.style.setProperty('--ca-sticky-clear', `${Math.ceil(covered - pad)}px`);
      el.style.setProperty('--ca-sticky-room', `${gutter(el.parentElement!, scroller)}px`);
      // What the keyboard reaches scrolls clear of the bar (WCAG 2.4.11); the window has it from base.css.
      if (scroller) scroller.style.scrollPaddingBottom = getComputedStyle(el).position === 'static' ? '' : `${el.offsetHeight}px`;
      // Moving the bar changes whether it rests on the edge, which the registry counts for floating layers.
      barInsets.measure();
      return box;
    };
    const box = update();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
    if (box) observer?.observe(box);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      el.style.removeProperty('--ca-sticky-clear');
      if (scroller) scroller.style.scrollPaddingBottom = '';
    };
  }
</script>

{#if show}
  <div {...rest} class="ca-sticky-actions ca-sticky-actions--{align} {className}" data-ca-blur="regular" data-ca-blur-wide-off data-layout={shell?.layout} {@attach keyboardAware()} {@attach fixedBar('bottom', { reserve: false })} {@attach clear}>
    <div class="ca-sticky-actions__inner">{@render children()}</div>
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-sticky-actions {
      position: sticky;
      /* Above a fixed bar the scroller runs under (a BottomNav): written from the bar insets. */
      bottom: var(--ca-sticky-clear, 0px);
      z-index: var(--ca-z-sticky);
      /* Bleeds to the panel edges so the blur covers the content scrolling underneath, never past the gutter there is. */
      margin: var(--ca-space-2) calc(min(var(--ca-page-px-sm), var(--ca-sticky-room, var(--ca-page-px-sm))) * -1) 0;
      padding: var(--ca-space-3) max(var(--ca-page-px-sm), var(--ca-safe-right)) calc(var(--ca-space-3) + var(--ca-safe-bottom)) max(var(--ca-page-px-sm), var(--ca-safe-left));
      background: var(--ca-glass-bg);
      box-shadow: inset 0 var(--ca-border-width) 0 var(--ca-outline-subtle);
    }

    .ca-sticky-actions__inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2);
    }

    .ca-sticky-actions--end .ca-sticky-actions__inner {
      justify-content: flex-end;
    }

    .ca-sticky-actions__inner :global(.ca-btn) {
      min-height: var(--ca-touch-target);
    }

    /* Touch screens: stretched buttons; ghost stays compact next to the primary. */
    @media (pointer: coarse) {
      .ca-sticky-actions--stretch .ca-sticky-actions__inner {
        flex-wrap: nowrap;
      }
      .ca-sticky-actions--stretch .ca-sticky-actions__inner > :global(.ca-btn) {
        flex: 1;
        width: 100%;
      }
      .ca-sticky-actions--stretch .ca-sticky-actions__inner > :global(.ca-btn--ghost) {
        flex: 0 0 auto;
        width: auto;
      }
    }
}
</style>
