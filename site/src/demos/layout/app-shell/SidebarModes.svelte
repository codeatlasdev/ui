<script lang="ts">
  import { AppShellLayout, Avatar, PageShell, KpiCard, KpiGrid, Card, SegmentedControl, type NavModule } from '@codeatlasdev/ui';
  import { SidebarNav } from '@codeatlasdev/ui/shell/sidebar';
  import { Activity, BarChart3, CreditCard, Home, Inbox, LayoutDashboard, Search, Settings, Users } from '@lucide/svelte';

  const modules: NavModule[] = [
    { id: 'home', label: 'Home', icon: Home, basePath: '/home', items: [{ id: 'home', label: 'Home', icon: Home, path: '/home' }] },
    {
      id: 'sales',
      label: 'Sales',
      icon: LayoutDashboard,
      basePath: '/sales',
      items: [
        { id: 'deals', label: 'Deals', icon: LayoutDashboard, path: '/sales/deals', count: 42 },
        { id: 'contacts', label: 'Contacts', icon: Users, path: '/sales/contacts' },
        { id: 'inbox', label: 'Inbox', icon: Inbox, path: '/sales/inbox', badge: 3 },
        { label: 'Insights', items: [{ id: 'reports', label: 'Reports', icon: BarChart3, path: '/sales/reports' }] },
      ],
    },
    {
      id: 'account',
      label: 'Account',
      icon: Settings,
      basePath: '/account',
      items: [
        { id: 'billing', label: 'Billing', icon: CreditCard, path: '/account/billing' },
        { id: 'activity', label: 'Activity', icon: Activity, path: '/account/activity' },
        { id: 'settings', label: 'Settings', icon: Settings, path: '/account/settings' },
      ],
    },
  ];

  let pathname = $state('/sales/deals');
  let surface = $state<'inset' | 'flush' | 'floating'>('inset');

  function intercept(e: MouseEvent) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest('a[href^="/"]');
    if (!a) return;
    e.preventDefault();
    pathname = a.getAttribute('href')!;
  }
  const title = $derived(pathname.split('/').pop()!.replace(/^./, (c) => c.toUpperCase()));
</script>

<div class="wrap">
  <SegmentedControl
    size="sm"
    aria-label="Surface"
    bind:value={surface}
    items={[{ value: 'inset', label: 'Inset' }, { value: 'flush', label: 'Flush' }, { value: 'floating', label: 'Floating' }]}
  />
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class="stage" onclick={intercept}>
    <AppShellLayout
      {modules}
      {pathname}
      navigation={SidebarNav}
      sidebarSurface={surface}
      onNavigate={(path) => (pathname = path)}
      persistPanel={false}
      mainId={null}
      skipLink={false}
    >
      {#snippet brand()}<span class="brand"><span class="brand__mark" aria-hidden="true">A</span><span class="brand__name">Acme</span></span>{/snippet}
      {#snippet railTop()}
        <button type="button" class="search" aria-label="Search" aria-keyshortcuts="Meta+K"><Search size={14} aria-hidden="true" /><span class="search__label">Search</span><kbd>⌘K</kbd></button>
      {/snippet}
      {#snippet railBottom()}
        <span class="me"><Avatar alt="Ana Lima" size="sm" /><span class="me__name">Ana Lima</span></span>
      {/snippet}
      <PageShell title={title} description={pathname}>
        <KpiGrid>
          <KpiCard title="Revenue" value="$118k" trend={23.4} />
          <KpiCard title="Deals" value="42" trend={8.1} />
        </KpiGrid>
        <Card full>
          <p class="hint">Press [ to fold the sidebar to the rail and back. Switch the surface above.</p>
        </Card>
      </PageShell>
    </AppShellLayout>
  </div>
</div>

<style>
  .wrap {
    display: grid;
    gap: var(--ca-space-3);
    width: 100%;
  }
  .stage {
    --stage-height: 520px;
    --ca-vh: 520px;
    position: relative;
    width: 100%;
    height: var(--stage-height);
    contain: layout paint;
    overflow: hidden;
    border-radius: var(--ca-radius-lg);
    box-shadow: inset 0 0 0 1px var(--ca-outline-subtle);
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-2);
    font-weight: var(--ca-font-weight-semibold);
  }
  .brand__mark {
    display: inline-grid;
    place-items: center;
    width: var(--ca-space-6);
    height: var(--ca-space-6);
    border-radius: var(--ca-radius-sm);
    background: var(--ca-brand-fill);
    color: var(--ca-brand-contrast);
    font-size: var(--ca-font-size-caption);
  }
  .search {
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    width: 100%;
    min-height: var(--ca-control-height);
    padding: 0 var(--ca-space-2);
    border: 0;
    border-radius: var(--ca-radius-md);
    background: var(--ca-action-hover);
    color: var(--ca-text-secondary);
    font: inherit;
    font-size: var(--ca-font-size-body2);
  }
  .search__label {
    flex: 1;
    text-align: start;
  }
  .search kbd {
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-hint);
  }
  .me {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-2);
    font-size: var(--ca-font-size-body2);
  }
  /* Collapsed, the same snippets sit in the 52px rail: the marks stay, the words go. */
  :global(.ca-rail) .search {
    justify-content: center;
  }
  :global(.ca-rail) :is(.brand__name, .search__label, .search kbd, .me__name) {
    display: none;
  }
  .hint {
    margin: 0;
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
  }
</style>
