<script lang="ts">
  /** Harness for ShellLinks.dom.test.ts: a shell whose links are the brand, the sidebar or panel items and a top bar. */
  import { House, Users } from '@lucide/svelte';
  import AppShellLayout from './AppShellLayout.svelte';
  import SidebarNav from './SidebarNav.svelte';
  import TopNav from './TopNav.svelte';
  import type { NavModule } from './types.js';

  let { onNavigate, navigation }: { onNavigate?: (path: string) => void; navigation: 'rail' | 'top' | 'sidebar' } = $props();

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

<AppShellLayout
  {modules}
  pathname="/crm/deals"
  {onNavigate}
  navigation={navigation === 'sidebar' ? SidebarNav : navigation}
  persistPanel={false}
  brandHref="/"
  brandLabel="Acme"
>
  {#snippet brand()}<span>A</span>{/snippet}
  {#snippet header()}{#if navigation === 'top'}<TopNav {modules} />{/if}{/snippet}
  <p>Page</p>
</AppShellLayout>
