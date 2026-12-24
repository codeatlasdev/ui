<script lang="ts">
  // Mount once in the root layout: the browser's Back (Android hardware Back, the iOS edge swipe, an
  // installed PWA's Back) closes the topmost modal layer instead of leaving the route. One history
  // entry per open Dialog, Sheet, Drawer, MobilePane, CommandPalette or Lightbox, pushed through
  // SvelteKit's shallow routing, so `page.state.caOverlays` carries the count. Also keeps the in-app
  // depth that `back(fallback)` reads.
  //
  // `pushState`, not `goto(url, { shallow: true })` (#1822, #1844): Kit 2 has no `shallow` option, so
  // that `goto` was a real navigation to the same URL (loaders re-run, focus reset to <body>), and
  // Kit 3 runs the navigation hooks for it (`beforeNavigate`, `onNavigate`, `afterNavigate`,
  // `navigating`). `pushState` adds the entry with none of them, in both, and Back to it is a state
  // change too. Kit 3 marks it deprecated and prints that once in dev.
  import { afterNavigate, beforeNavigate, goto, pushState } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { type OverlayBridge, bridgeOverlaysToHistory } from '../utils/overlay-history.js';
  import { withPageInPlace } from '../primitives/scroll-lock.js';
  import { trackNavigation } from './navigation-depth.js';
  import { onOverlayUnwind } from './overlay-navigation.js';
  import { devWarn } from '../utils/dev-warn.js';

  interface OverlayPageState {
    caOverlays?: number;
  }
  const overlays = () => (page.state as OverlayPageState).caOverlays ?? 0;

  let bridge: OverlayBridge | undefined;
  /** Set while a navigation waits for Kit to settle on the page's own entry. */
  let onPageEntry: (() => void) | undefined;
  // Kit applies Back to the page's entry asynchronously and ends by clearing `page.state`; a
  // navigation issued before that is superseded by it and never happens.
  $effect(() => {
    if (overlays() > 0) return;
    onPageEntry?.();
    onPageEntry = undefined;
  });

  onMount(() => {
    // A reload empties `page.state`: the bridge finds a stale entry by the mark it writes into the
    // raw history entry, which Kit keeps (#1792).
    bridge = bridgeOverlaysToHistory({
      push: (n) => pushState('', { caOverlays: n } as App.PageState),
    });
    const offUnwind = onOverlayUnwind(unwind);
    return () => {
      offUnwind();
      bridge?.();
      bridge = undefined;
    };
  });

  /** Gives the overlay entries back and waits until Kit is on the page's own entry. */
  async function unwind() {
    if (!bridge || bridge.entries() === 0) return;
    // Back to the page's entry is a state change for Kit, not a navigation: wait until Kit has applied
    // it (a second at most) before anything navigates from that entry.
    const { promise: settled, resolve } = Promise.withResolvers<void>();
    onPageEntry = resolve;
    setTimeout(resolve, 1000);
    await bridge.unwind();
    await settled;
  }

  // A navigation started while layers are open (a link inside a dialog, `goto`) would leave the
  // overlay entries under the new page. Cancel it, unwind them in one traversal, then re-issue it.
  beforeNavigate(({ cancel, to, type, willUnload, complete }) => {
    if (type === 'popstate' || willUnload || !to || !bridge || bridge.entries() === 0) {
      // Kit stores the position of the page it leaves and scrolls the next one: with a layer open on iOS both would
      // meet a pinned body (#2791).
      if (!willUnload) void withPageInPlace(() => complete.catch(() => {}));
      return;
    }
    // A same-URL state update is not a page change.
    if (to.url.href === location.href) return;
    cancel();
    // Kit hands this hook the target and never the options of the `goto`, so the replay cannot keep them (#2518).
    if (type === 'goto')
      devWarn('overlay-goto', 'goto() while an overlay is open is replayed without its options (replace, scroll, focus, state): use closeThenGoto(url, options) from @codeatlasdev/ui/kit');
    const target = to.url.href;
    void unwind().then(() => goto(target));
  });

  afterNavigate((nav) => {
    const { type } = nav;
    // Only a popstate navigation carries a history delta.
    trackNavigation(type, type === 'popstate' ? nav.delta : undefined);
  });
</script>
