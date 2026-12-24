<script lang="ts">
  // What SvelteKit does after a client-side navigation, for any other router (#1885). Give it the router's
  // `pathname`; on every change after the first it scrolls (to the `#hash`, to the top, or back to where the page was
  // left on Back/Forward), moves focus to the main region and announces the new title. Renders nothing: there is no
  // root element to forward attributes to. In SvelteKit mount `RouteAnnouncer` from `/kit` instead (Kit scrolls
  // and moves focus itself).
  import { pageScrollY, withPageInPlace } from '../../primitives/scroll-lock.js';
  import { announcePage } from '../../utils/announce.js';

  interface Props {
    /** The router's current path. Each change after the first is one navigation. */
    pathname: string;
    /** Prefix spoken before the title, e.g. "Navigated to". Omit to speak the title alone. */
    prefix?: string;
    /** `id` of the element that takes focus after a navigation (`AppShellLayout` renders `main`). */
    mainId?: string;
  }

  let { pathname, prefix, mainId = 'main' }: Props = $props();

  const saved = new Map<string, number>();
  let shown: string | undefined;
  let popped = false;

  $effect(() => {
    const restoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const onPop = () => (popped = true);
    const onScroll = () => shown !== undefined && saved.set(shown, pageScrollY());
    addEventListener('popstate', onPop);
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      history.scrollRestoration = restoration;
      removeEventListener('popstate', onPop);
      removeEventListener('scroll', onScroll);
    };
  });

  $effect(() => {
    const path = pathname;
    if (shown === undefined || path === shown) {
      shown = path;
      return;
    }
    const back = popped;
    popped = false;
    shown = path;
    // Wait a frame so the new route has rendered, set its <title> and laid out its height.
    requestAnimationFrame(() => {
      const anchor = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      // A menu of the layout may still be open over the new route: on iOS its lock would put the old position back.
      void withPageInPlace(() => {
        if (anchor) anchor.scrollIntoView();
        else scrollTo({ top: back ? (saved.get(path) ?? 0) : 0, behavior: 'instant' });
      });
      const main = document.getElementById(mainId);
      if (main && !main.hasAttribute('tabindex')) main.tabIndex = -1;
      main?.focus({ preventScroll: true });
      announcePage(prefix);
    });
  });
</script>
