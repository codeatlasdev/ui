<script lang="ts">
  /** Harness for the AppShell DOM tests: a shell with a brand link, sidebar or panel items, a top bar and an optional `context`. */
  import { House, Users } from '@lucide/svelte';
  import AppShellLayout from './AppShellLayout.svelte';
  import ShellContext from './ShellContext.svelte';
  import SidebarNav from './SidebarNav.svelte';
  import TopNav from './TopNav.svelte';
  import type { NavModule } from './types.js';

  let { onNavigate, navigation, context = false, collapsed = false }: {
    onNavigate?: (path: string) => void;
    navigation: 'rail' | 'top' | 'sidebar';
    /** Pass a `ShellContext` named "Acme Corp" as the shell's `context`. */
    context?: boolean;
    /** Start with the panel or sidebar closed (no spring to wait for). */
    collapsed?: boolean;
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

{#snippet contextView()}<ShellContext label="Acme Corp" caption="Owner" />{/snippet}

<AppShellLayout
  {modules}
  pathname="/crm/deals"
  {onNavigate}
  navigation={navigation === 'sidebar' ? SidebarNav : navigation}
  persistPanel={false}
  brandHref="/"
  brandLabel="Acme"
  context={context ? contextView : undefined}
  autoCollapseBelow={collapsed ? Number.MAX_SAFE_INTEGER : undefined}
>
  {#snippet brand()}<span>A</span>{/snippet}
  {#snippet header()}{#if navigation === 'top'}<TopNav {modules} />{/if}{/snippet}
  <p>Page</p>
</AppShellLayout>
