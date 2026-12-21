<script lang="ts">
  // The SPA recipe (docs/getting-started/spa-recipe) without the fetch: one router, the shell and RouteChange.
  import { LayoutDashboard, Users } from '@lucide/svelte';
  import AppShellLayout from '../components/AppShell/AppShellLayout.svelte';
  import type { NavModule } from '../components/AppShell/types.js';
  import PageShell from '../components/PageShell/PageShell.svelte';
  import RouteChange from '../components/RouteChange/RouteChange.svelte';
  import { interceptLinks, setRouter } from './route-link.js';

  const modules: NavModule[] = [
    {
      id: 'main',
      label: 'Main',
      icon: LayoutDashboard,
      basePath: '/',
      items: [
        { id: 'home', label: 'Dashboard', icon: LayoutDashboard, path: '/' },
        { id: 'users', label: 'Users', icon: Users, path: '/users' },
      ],
    },
  ];

  let pathname = $state(location.pathname);
  setRouter({
    navigate(href) {
      const url = new URL(href, location.href);
      history.pushState({}, '', url);
      pathname = url.pathname;
      document.title = url.pathname === '/users' ? 'Users' : 'Dashboard';
    },
  });
  $effect(() => interceptLinks());
</script>

<RouteChange {pathname} />
<AppShellLayout {modules} {pathname} persistPanel={false}>
  {#if pathname === '/users'}
    <PageShell title="Users" backHref="/"><p>Users</p></PageShell>
  {:else}
    <PageShell title="Dashboard"><a href="/users" data-own>see the users</a></PageShell>
  {/if}
</AppShellLayout>
