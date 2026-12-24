<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import type { ShellSlot } from './shell-slot.js';
  import { fixedBar } from '../../stores/bar-insets.svelte.js';
  import './mobile-header-center.css';

  /** Other attributes go to the root `<header>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'class'> {
    /** Brand before the title. It gets `{ collapsed }`, true beside a title: the mark only, the page is the title. */
    leading?:  Snippet<[ShellSlot]>;
    title?:    string;
    /** Replaces the plain title text (e.g. a tappable session title). */
    titleSlot?: Snippet;
    /** `center`: the title is centred on the header, between `leading` and `trailing`. @default 'start' */
    titleAlign?: 'start' | 'center';
    /** The app's context (a `ShellContext`), compact at the trailing edge before `trailing`: the page stays the title. */
    context?:  Snippet<[ShellSlot]>;
    /** Actions at the end of the bar. */ trailing?: Snippet;
    class?:    string;
  }

  let { leading, title, titleSlot, titleAlign, context, trailing, class: className = '', ...rest }: Props = $props();
</script>

<header {...rest} class={['ca-mobile-header', { 'ca-mobile-header--center': titleAlign === 'center' }, className]} {@attach fixedBar('top', { reserve: false })}>
  <div class="ca-mobile-header__inner">
    {#if leading}
      <div class="ca-mobile-header__leading">{@render leading({ collapsed: !!(title || titleSlot) })}</div>
    {/if}
    {#if titleSlot}
      <div class="ca-mobile-header__title ca-mobile-header__title--custom">{@render titleSlot()}</div>
    {:else}
      <span class="ca-mobile-header__title">{title ?? ''}</span>
    {/if}
    {#if context || trailing}
      <div class="ca-mobile-header__trailing">{@render context?.({ collapsed: false })}{@render trailing?.()}</div>
    {/if}
  </div>
</header>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-mobile-header {
      /* The shell wraps this in a flex row on mobile: fill it instead of shrinking to the title. */
      flex: 1;
      min-width: 0;
      position: sticky;
      top: 0;
      z-index: var(--ca-z-sticky);
      /* Notch / dynamic island: the header background extends under the status bar.
         Opaque on purpose: browsers tint the status bar from this element (Safari 26
         samples sticky/fixed edge elements; a translucent color there never matches). */
      padding-top: var(--ca-safe-top);
      background-color: var(--ca-chrome-surface);
      box-shadow: inset 0 calc(var(--ca-border-width) * -1) 0 var(--ca-outline-subtle);
    }

    .ca-mobile-header__inner {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      /* One 48px row; a title that wraps (zoom, text spacing, a long name) grows it. The vertical air is the
         title's own padding, so a single line keeps the row at 48px and only a wrapped one adds to it. */
      min-height: var(--ca-space-12);
      /* Too narrow for the brand, the longest word of the title and the actions: they take a second line. */
      flex-wrap: wrap;
      row-gap: 0;
      padding: 0 max(var(--ca-space-4), var(--ca-safe-left)) 0 max(var(--ca-space-4), var(--ca-safe-right));
    }

    .ca-mobile-header__leading {
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }

    .ca-mobile-header__title {
      font-size: var(--ca-font-size-h6);
      font-family: var(--ca-font-display);
      font-weight: var(--ca-font-weight-semibold);
      letter-spacing: var(--ca-heading-tracking);
      text-transform: var(--ca-heading-case);
      color: var(--ca-text-primary);
      /* Not `anywhere`: with it the longest word is one letter, and a tight row stacked the title letter by letter. */
      overflow-wrap: break-word;
      padding-block: var(--ca-space-1-5);
      flex: 1 1 min-content;
      min-width: 0;
    }

    .ca-mobile-header__title--custom {
      flex-basis: var(--ca-space-16);
      display: flex;
      align-items: center;
    }

    /* A custom title truncates like the plain one: its children may shrink. */
    .ca-mobile-header__title--custom > :global(*) {
      min-width: 0;
      max-width: 100%;
    }

    /* An `ActionBar` measures its own room: the trailing area takes what the title leaves (at least one action and
       its More button) instead of the width of its content, which would be the width it is trying to measure. */
    .ca-mobile-header__inner:has(.ca-mobile-header__trailing > :global(.ca-action-bar)) { flex-wrap: nowrap; }
    .ca-mobile-header__inner:has(.ca-mobile-header__trailing > :global(.ca-action-bar)) .ca-mobile-header__title {
      flex: 0 1 auto;
    }
    .ca-mobile-header__trailing:has(> :global(.ca-action-bar)) {
      flex: 1 1 0;
      min-width: calc(var(--ca-touch-target) * 2);
      max-width: none;
    }

    .ca-mobile-header__trailing {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--ca-space-2);
      /* The actions keep their size: a long title wraps in its own column and never runs under them. */
      flex: 0 0 auto;
      /* Keep the title readable: the actions take at most ~60% of the row. */
      max-width: 60%;
      margin-inline-start: auto;
    }
}
</style>
