<script lang="ts">
  import { CommandPalette, Kbd, type NavModule } from '@codeatlasdev/ui';
  import { Search, Home, Users, Settings, BarChart3, FileText, CreditCard } from '@lucide/svelte';

  let open = $state(false);
  let picked = $state('');

  const modules: NavModule[] = [
    {
      id: 'app',
      label: 'App',
      icon: Home,
      basePath: '/app',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: Home, path: '/app/dashboard' },
        { id: 'users', label: 'Users', icon: Users, path: '/app/users' },
        { id: 'reports', label: 'Reports', icon: BarChart3, path: '/app/reports' },
      ],
    },
    {
      id: 'account',
      label: 'Account',
      icon: Settings,
      basePath: '/account',
      items: [
        { id: 'settings', label: 'Settings', icon: Settings, path: '/account/settings' },
        { id: 'billing', label: 'Billing', icon: CreditCard, path: '/account/billing' },
        { id: 'docs', label: 'Documentation', icon: FileText, path: '/account/docs' },
      ],
    },
  ];
</script>

<CommandPalette {modules} onNavigate={(path) => (picked = path)} bind:open />

<button type="button" class="search" onclick={() => (open = true)}>
  <Search size={16} aria-hidden="true" />
  <span>Open command palette</span>
  <Kbd>⌘K</Kbd>
</button>
{#if picked}<span class="picked" aria-live="polite">Selected: <code>{picked}</code></span>{/if}

<style>
  .search { display: flex; align-items: center; gap: var(--ca-space-2); inline-size: 100%; max-inline-size: 24rem; margin-inline: auto; min-block-size: var(--ca-touch-target); padding-inline: var(--ca-space-4); border: var(--ca-border-width) solid var(--ca-outline-subtle); border-radius: var(--ca-radius-pill); background: var(--ca-surface-base); color: var(--ca-text-secondary); font: inherit; cursor: pointer; }
  .search span { flex: 1; text-align: start; }
  .picked { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .picked code { font-family: var(--ca-font-mono); color: var(--ca-brand-text); }
</style>
