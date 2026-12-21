<script lang="ts">
  /** Harness: `navigation="top"` whose bar holds a `NavigationMenu variant="pill"` (grouped pills, sectioned panels). */
  import { House, Store, Users } from '@lucide/svelte';
  import AppShellLayout from './AppShellLayout.svelte';
  import TopNav from './TopNav.svelte';
  import NavigationMenu from '../NavigationMenu/NavigationMenu.svelte';
  import NavigationMenuItem from '../NavigationMenu/NavigationMenuItem.svelte';
  import NavigationMenuLink from '../NavigationMenu/NavigationMenuLink.svelte';
  import NavigationMenuSection from '../NavigationMenu/NavigationMenuSection.svelte';
  import type { NavModule } from './types.js';

  const modules: NavModule[] = [
    { id: 'home', label: 'Home', icon: House, basePath: '/', items: [] },
    { id: 'sales', label: 'Sales', icon: Store, basePath: '/leads', items: [] },
  ];
</script>

<AppShellLayout {modules} pathname="/" navigation="top" persistPanel={false} skipLink={false} mobileHeader={false}>
  {#snippet header()}
    <TopNav>
      {#snippet brand()}<span>Acme</span>{/snippet}
      <NavigationMenu variant="pill" aria-label="Main">
        <NavigationMenuLink href="/" icon={House} current>Home</NavigationMenuLink>
        <NavigationMenuItem label="Sales" icon={Store}>
          <NavigationMenuSection title="Pipeline">
            <NavigationMenuLink href="/leads" icon={Users} description="Every open lead">Leads</NavigationMenuLink>
          </NavigationMenuSection>
        </NavigationMenuItem>
      </NavigationMenu>
    </TopNav>
  {/snippet}
  <p>Page</p>
</AppShellLayout>
