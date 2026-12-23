<script lang="ts">
  /** Harness for the AppShell DOM tests: a shell with a brand link, sidebar or panel items, a top bar and an optional `context`. */
  import { House, Users } from '@lucide/svelte';
  import AppShellLayout from './AppShellLayout.svelte';
  import ShellContext from './ShellContext.svelte';
  import CommandPaletteTrigger from '../CommandPalette/CommandPaletteTrigger.svelte';
  import OwnSidebar from './OwnSidebar.test.svelte';
  import SidebarNav from './SidebarNav.svelte';
  import TopNav from './TopNav.svelte';
  import PageShell from '../PageShell/PageShell.svelte';
  import Screen from '../Screen/Screen.svelte';
  import StickyActions from '../StickyActions/StickyActions.svelte';
  import type { NavModule } from './types.js';

  let { onNavigate, navigation, context = false, collapsed = false, pathname = '/crm/deals', scroll, tallHeader = false, slots = false, ownSidebar = false, mobileBreakpoint, title, bars = false, indicator, panelOpen, onPanelOpenChange, persistPanel = false }: {
    indicator?: 'line' | 'pill';
    panelOpen?: boolean;
    persistPanel?: boolean;
    onPanelOpenChange?: (open: boolean) => void;
    /** Render a `Screen` with a primary action and a `StickyActions` as the page. */
    bars?: boolean;
    mobileBreakpoint?: number;
    /** Render a `PageShell` with this title as the page. */
    title?: string;
    onNavigate?: (path: string) => void;
    navigation: 'rail' | 'top' | 'sidebar';
    /** Pass a `ShellContext` named "Acme Corp" as the shell's `context`. */
    context?: boolean;
    /** Start with the panel or sidebar closed (no spring to wait for). */
    collapsed?: boolean;
    pathname?: string;
    scroll?: 'shell' | 'document';
    /** A mobile header of the app's own, instead of the built-in one. */
    tallHeader?: boolean;
    /** Pass slots that draw themselves by `collapsed`, and a `CommandPaletteTrigger` as `railTop`. */
    slots?: boolean;
    /** A sidebar of the app's own, written before the slots took an argument. */
    ownSidebar?: boolean;
  } = $props();

  const modules: NavModule[] = [
    {
      id: 'crm',
      label: 'CRM',
      icon: House,
      basePath: '/crm',
      items: [
        { id: 'deals', label: 'Deals', icon: House, path: '/crm/deals' },
        { id: 'team', label: 'Team', icon: Users, path: '/crm/team' },
        { id: 'docs', label: 'Docs', icon: House, path: 'https://docs.example.com/crm' },
      ],
    },
    { id: 'people', label: 'People', icon: Users, basePath: '/people', items: [{ id: 'all', label: 'All', icon: Users, path: '/people' }] },
  ];
</script>

{#snippet slotTop({ collapsed }: { collapsed: boolean })}<CommandPaletteTrigger /><i data-slot="top">{collapsed}</i>{/snippet}
{#snippet slotBottom({ collapsed }: { collapsed: boolean })}<i data-slot="bottom">{collapsed}</i>{/snippet}
{#snippet slotContext({ collapsed }: { collapsed: boolean })}<i data-slot="context">{collapsed}</i>{/snippet}
{#snippet ownHeader()}<header>Own header</header>{/snippet}
{#snippet contextView()}<ShellContext label="Acme Corp" caption="Owner" />{/snippet}

<AppShellLayout
  {panelOpen}
  {onPanelOpenChange}
  {modules}
  {pathname}
  {scroll}
  {mobileBreakpoint}
  bottomNavIndicator={indicator}
  mobileHeader={tallHeader ? ownHeader : true}
  {onNavigate}
  navigation={ownSidebar ? OwnSidebar : navigation === 'sidebar' ? SidebarNav : navigation}
  {persistPanel}
  brandHref="/"
  brandLabel="Acme"
  context={slots ? slotContext : context ? contextView : undefined}
  railTop={slots ? slotTop : undefined}
  railBottom={slots ? slotBottom : undefined}
  autoCollapseBelow={collapsed ? Number.MAX_SAFE_INTEGER : undefined}
>
  {#snippet brand({ collapsed })}<span data-slot="brand">{slots ? collapsed : 'A'}</span>{/snippet}
  {#snippet header()}{#if navigation === 'top'}<TopNav {modules} />{/if}{/snippet}
  {#if bars}
    <Screen kind="custom" reason="test" entity={{ title: 'Deal' }} primary={{ id: 'save', label: 'Save', run: () => {} }} />
    <StickyActions><button type="button">Apply</button></StickyActions>
  {:else if title}<PageShell {title}><p>Page</p></PageShell>{:else}<p>Page</p>{/if}
</AppShellLayout>
