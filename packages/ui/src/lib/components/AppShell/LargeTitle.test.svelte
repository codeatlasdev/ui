<script lang="ts">
  /** Harness: a shell whose mobile header is a `LargeTitleHeader`, over a page with its own `<h1>`. */
  import { House } from '@lucide/svelte';
  import AppShellLayout from './AppShellLayout.svelte';
  import LargeTitleHeader from './LargeTitleHeader.svelte';
  import type { NavModule } from './types.js';

  let { scroll }: { scroll?: 'shell' | 'document' } = $props();
  const modules: NavModule[] = [
    { id: 'crm', label: 'CRM', icon: House, basePath: '/crm', items: [{ id: 'deals', label: 'Deals', icon: House, path: '/crm/deals' }] },
  ];
</script>

{#snippet bar()}<LargeTitleHeader title="Deals" />{/snippet}

<AppShellLayout {modules} pathname="/crm/deals" persistPanel={false} mobileHeader={bar} {scroll}>
  <h1>Deals</h1>
  <p>Page</p>
</AppShellLayout>
