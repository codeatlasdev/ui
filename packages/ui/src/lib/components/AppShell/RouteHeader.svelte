<script lang="ts">
  /**
   * The mobile header driven by a route registry (`defineRoutes`): the route's `title`, a Back button
   * (44 x 44, in place of the brand) on a route that has a parent and is not a tab root, and a "+" link
   * for the route's `create` while its `can` is true. Opt-in through `AppShellLayout`'s `mobileHeader`
   * (a snippet replaces the default header), so none of it is in the shell's bundle unless used. It reads
   * the current path and the router hook from the shell:
   *
   *   {#snippet header()}<RouteHeader {routes} onBack={nav.back} leading={brand} />{/snippet}
   *   <AppShellLayout mobileHeader={header} … />
   */
  import { linkUrl } from '../../utils/safe-url.js';
  import { ChevronLeft, Plus } from '@lucide/svelte';
  import { getContext, type Snippet } from 'svelte';
  import type { ComponentProps } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { common } from '../../i18n/groups/common.js';
  import type { Routes } from '../../utils/routes.js';
  import MobileHeader from './MobileHeader.svelte';
  import { routeLink } from '../../utils/route-link.js';
  import type { Navigate, SidebarState } from './types.js';

  /** Other attributes go to the root `<MobileHeader>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof MobileHeader>, 'routes' | 'pathname' | 'onBack' | 'backLabel' | 'onNavigate' | 'leading' | 'title' | 'titleSlot' | 'trailing' | 'children' | 'class'> {
    routes: Routes;
    /** Current path; defaults to the one of the enclosing `AppShellLayout`. */
    pathname?: string;
    /** What Back does: `useAppBack(routes).back` from `@codeatlasdev/ui/kit`. Without it the button is not shown. */
    onBack?: () => void;
    /** Name of the Back button; default is the translated "Back". */
    backLabel?: string;
    /** A plain click on the "+" goes here; defaults to the `onNavigate` of the enclosing `AppShellLayout`. */
    onNavigate?: Navigate;
    /** Brand mark, shown where there is no Back button (give the one you give the shell's `brand`). */
    leading?: Snippet;
    /** Drawn between Back and the title (a photo, an avatar, an icon). Unlike `leading` it stays when Back shows. */
    media?: Snippet;
    /** Shown when the path has no entry in `routes`. */
    title?: string;
    /** Your own title markup, in place of `title`. */ titleSlot?: Snippet;
    /** Actions at the end of the bar. */ trailing?: Snippet;
  }

  let { routes, pathname, onBack, backLabel, onNavigate, leading, media, title, titleSlot, trailing, ...rest }: Props = $props();
  const shell = getContext<SidebarState | undefined>('appshell');
  const path = $derived(pathname ?? shell?.pathname ?? '');
  const go = $derived(onNavigate ?? shell?.navigate);
  const t = useMessages(common);

  let route = $derived(routes.at(path));
  let back = $derived(onBack && routes.showsBack(path) ? onBack : undefined);
</script>

{#snippet backButton()}
  <button type="button" class="ca-route-header__back" aria-label={backLabel ?? t().common.back} onclick={back}>
    <ChevronLeft size={24} aria-hidden="true" />
  </button>
  {#if media}<span class="ca-route-header__media">{@render media()}</span>{/if}
{/snippet}

{#snippet actions()}
  {#if route?.create}
    {@const to = route.create}
    <a
      class="ca-route-header__create"
      href={linkUrl(to.href)}
      aria-label={to.label}
      onclick={(e) => routeLink(e, go, 'link')}
    ><Plus size={22} aria-hidden="true" /></a>
  {/if}
  {@render trailing?.()}
{/snippet}

<MobileHeader {...rest}
  leading={back ? backButton : leading}
  title={route?.title ?? title}
  {titleSlot}
  trailing={route?.create || trailing ? actions : undefined}
/>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-route-header__back,
    .ca-route-header__create {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: var(--ca-touch-target);
      min-height: var(--ca-touch-target);
      padding: 0;
      border: none;
      background: transparent;
      color: var(--ca-text-primary);
      border-radius: var(--ca-radius-control);
      text-decoration: none;
      -webkit-tap-highlight-color: transparent;
    }
    /* The 44px target sits on the header's 16px gutter: pull the chevron back to the page edge. */
    .ca-route-header__back { margin-inline-start: calc(var(--ca-space-2) * -1); }
    .ca-route-header__media { display: flex; align-items: center; margin-inline-end: var(--ca-space-1); }
    .ca-route-header__create { color: var(--ca-brand-text); }
}
</style>
