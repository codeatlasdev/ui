<script lang="ts">
  import { AppShellLayout, Avatar, PageShell, KpiCard, KpiGrid, Card, CommandPaletteTrigger, SegmentedControl, type NavModule } from '@codeatlasdev/ui';
  import { SidebarNav } from '@codeatlasdev/ui/shell/sidebar';
  import { Activity, BarChart3, CreditCard, Home, Inbox, LayoutDashboard, Settings, Users } from '@lucide/svelte';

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

  const title = $derived(pathname.split('/').pop()!.replace(/^./, (c) => c.toUpperCase()));
</script>

<div class="wrap">
  <SegmentedControl
    size="sm"
    aria-label="Surface"
    bind:value={surface}
    items={[{ value: 'inset', label: 'Inset' }, { value: 'flush', label: 'Flush' }, { value: 'floating', label: 'Floating' }]}
  />
  <div class="stage">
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
      {#snippet brand({ collapsed })}<span class="brand"><span class="brand__mark" aria-hidden="true">A</span>{#if !collapsed}Acme{/if}</span>{/snippet}
      {#snippet railTop()}<CommandPaletteTrigger />{/snippet}
      {#snippet railBottom({ collapsed })}
        <span class="me"><Avatar alt="Ana Lima" size="sm" />{#if !collapsed}Ana Lima{/if}</span>
      {/snippet}
      <PageShell title={title} description={pathname}>
        <KpiGrid>
          <KpiCard title="Revenue" value="$118k" trend={23.4} />
          <KpiCard title="Deals" value="42" trend={8.1} />
        </KpiGrid>
        <Card full>
          <p class="wide-only">The rail shows from 900px up.</p>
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
    /* WebKit stops painting what a fixed box holds under containment alone, once the page scrolls; a transform cures it. */
    translate: 0;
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
  .me {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-2);
    font-size: var(--ca-font-size-body2);
  }
  .wide-only {
    margin: 0 0 var(--ca-space-2);
    font-size: var(--ca-font-size-body2);
    font-weight: var(--ca-font-weight-semibold);
  }
  @media (min-width: 900px) {
    .wide-only {
      display: none;
    }
  }
  .hint {
    margin: 0;
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
  }
</style>
