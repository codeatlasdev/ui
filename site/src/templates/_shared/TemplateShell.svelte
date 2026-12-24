<script lang="ts">
  // Shared chrome for the admin and app templates: AppShellLayout + rail actions + ⌘K palette. On a phone the page
  // title is large and gives way to the bar as it scrolls, and each bottom tab remembers the screen it was left on.
  import {
    AppShellLayout, Avatar, CommandPalette, IconButton, LargeTitleHeader, NotificationBell, Toaster, createTabMemory,
  } from '@codeatlasdev/ui';
  import type { NotificationItem } from '@codeatlasdev/ui';
  import { ArrowLeft, LogOut, Search } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import Mark from '../torra/Mark.svelte';
  import { appModules } from './modules';

  interface Props {
    /** Route prefix, e.g. "/templates/admin". */
    base: string;
    pathname: string;
    /** Adds the Products page to the nav (only the app template has one). */
    products?: boolean;
    user: { name: string; role: string };
    /** Shows a sign-out button in the rail when provided. */
    onSignOut?: () => void;
    children: Snippet;
  }
  let { base, pathname, products = false, user, onSignOut, children }: Props = $props();

  // Item paths keep their trailing slash: Astro's pathname always has one and static hosting needs it.
  const modules = $derived(appModules(base, { products }));
  // A tab root is each module's first page: another tab returns to where it was left, the current one to its root.
  const tabs = $derived(createTabMemory({ roots: modules.map((m) => `${m.basePath}/`) }));
  const go = (path: string) => location.assign(path);
  const navigate = (path: string) => tabs.navigate(go, () => location.pathname)(path);
  // The bar's title once the page's large title has scrolled away: the page whose path is the longest prefix.
  const barTitle = $derived(
    modules
      .flatMap((m) => m.items)
      .filter((i) => 'path' in i && pathname.startsWith(i.path))
      .sort((a, b) => ('path' in b ? b.path.length : 0) - ('path' in a ? a.path.length : 0))[0]?.label ?? ''
  );

  let cmdOpen = $state(false);
  let notifications = $state<NotificationItem[]>([
    { id: '1', title: 'Fern Street has not ordered', body: 'Their usual 10 kg was due on Dec 16.',      time: '09:05',     read: false, variant: 'warning' },
    { id: '2', title: 'Juniper & Co paid $468',      body: 'Invoice 2031 is settled.',                  time: '08:45',     read: false, variant: 'success' },
    { id: '3', title: 'Huila Supremo is running low', body: '6 kg on the shelf, 18 kg ordered.',        time: '07:00',     read: false, variant: 'warning' },
    { id: '4', title: 'Kiln Studio paid $232',       body: 'Their first invoice.',                      time: 'Yesterday', read: true,  variant: 'default' },
  ]);

  const handleRead    = (id: string) => (notifications = notifications.map((n) => (n.id === id ? { ...n, read: true } : n)));
  const handleReadAll = () => (notifications = notifications.map((n) => ({ ...n, read: true })));
  const handleClear   = () => (notifications = notifications.filter((n) => n.read));
</script>

{#snippet header()}
  <LargeTitleHeader title={barTitle}>
    {#snippet leading()}
      <a href="{base}/dashboard/" class="tpl-avatar" aria-label="Torra, today"><Mark size={26} /></a>
    {/snippet}
    {#snippet trailing()}
      <IconButton variant="ghost" aria-label="Search" onclick={() => (cmdOpen = true)}><Search size={18} /></IconButton>
      <a href="{base}/profile/" class="tpl-avatar"><span class="ca-sr-only">My profile: {user.name}</span><Avatar alt={user.name} size="sm" decorative /></a>
    {/snippet}
  </LargeTitleHeader>
{/snippet}

<AppShellLayout {modules} {pathname} onNavigate={navigate} mainId={null} mobileHeader={header} brandHref="{base}/dashboard/" brandLabel="Torra, today">
  {#snippet brand()}<Mark size={30} />{/snippet}

  {#snippet railBottom()}
    <a href="/templates/" class="ca-rail-btn" aria-label="Back to templates" title="Back to templates">
      <ArrowLeft size={16} stroke-width={1.6} />
    </a>
    <button type="button" class="ca-rail-btn" aria-label="Search (⌘K)" title="Search" onclick={() => (cmdOpen = true)}>
      <Search size={16} stroke-width={1.6} />
    </button>
    <NotificationBell {notifications} onRead={handleRead} onReadAll={handleReadAll} onClear={handleClear} />
    {#if onSignOut}
      <button type="button" class="ca-rail-btn ca-rail-btn--danger" aria-label="Sign out" title="Sign out" onclick={onSignOut}>
        <LogOut size={16} stroke-width={1.6} />
      </button>
    {/if}
    <a href="{base}/profile/" class="ca-rail-avatar" title="{user.name} · {user.role}">
      <span class="ca-sr-only">My profile: {user.name}</span>
      <Avatar alt={user.name} size="sm" decorative />
    </a>
  {/snippet}

  <main id="main" class="app-main" tabindex="-1">{@render children()}</main>
</AppShellLayout>

<CommandPalette {modules} bind:open={cmdOpen} onNavigate={go} />
<Toaster />

<style>
  .app-main { display: contents; }
  .tpl-avatar { display: inline-flex; align-items: center; justify-content: center; min-width: var(--ca-touch-target); min-height: var(--ca-touch-target); }
</style>
