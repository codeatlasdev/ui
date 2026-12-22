<script lang="ts">
  import { chain } from '../../utils/chain.js';
  import type { HTMLAnchorAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { skipLink } from '../../i18n/groups/skipLink.js';
  const t = useMessages(skipLink);

  /** Other attributes go to the root `<a>`. */
  interface Props extends Omit<HTMLAnchorAttributes, 'href' | 'class' | 'children'> {
    /** Fragment id of the main landmark to jump to. Must match the `id` of the `<main>`. */
    href?: string;
    class?: string;
    /** Replaces the localized "Skip to content" label. */
    children?: Snippet;
  }

  let { href = '#main', class: className = '', children, ...rest }: Props = $props();

  // Same-page fragment links do not move focus in every browser (and SvelteKit's router
  // intercepts them), so focus the target explicitly. `tabindex="-1"` on it makes that work.
  function jump(e: MouseEvent) {
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    e.preventDefault();
    target.focus({ preventScroll: false });
  }
</script>

<a {...rest} class="ca-skip-link {className}" {href} onclick={chain(rest.onclick, jump)}>
  {#if children}{@render children()}{:else}{t().skipLink.label}{/if}
</a>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-skip-link {
      position: fixed;
      top: calc(var(--ca-space-2) + var(--ca-safe-top));
      left: calc(var(--ca-space-2) + var(--ca-safe-left));
      z-index: calc(var(--ca-z-modal) + 10);
      padding: var(--ca-space-2-5) var(--ca-space-4);
      border-radius: var(--ca-radius-md);
      background: var(--ca-brand-fill);
      color: var(--ca-brand-contrast);
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-semibold);
      text-decoration: none;
      /* Invisible in its own place until focused: no paint and no taps, still in the tab order and the
         accessibility tree. Never parked above the screen: iOS Safari shifts fixed boxes while its bars move,
         and half of the link showed over the page (#2304). */
      opacity: 0;
      pointer-events: none;
    }

    .ca-skip-link:focus-visible {
      opacity: 1;
      pointer-events: auto;
    }

    /* A 44px hit area under a coarse pointer without growing the link (the shared rule in base.css lists only core controls). */
    @media (pointer: coarse) {
      .ca-skip-link::after {
        content: "";
        position: absolute;
        top: 50%;
        left: 50%;
        width: max(100%, var(--ca-touch-target));
        height: max(100%, var(--ca-touch-target));
        translate: -50% -50%;
      }
    }

    @media (forced-colors: active) {
      .ca-skip-link {
        border: var(--ca-border-width) solid CanvasText;
      }
    }
}
</style>
