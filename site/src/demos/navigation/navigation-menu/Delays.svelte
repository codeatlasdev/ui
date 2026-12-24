<script lang="ts">
  import { Card, NavigationMenu, NavigationMenuItem, NavigationMenuLink } from '@codeatlasdev/ui';
</script>

<Card title="Northwind docs" headingLevel={3} full>
  <NavigationMenu aria-label="Docs sections" openDelay={0} closeDelay={400}>
    <NavigationMenuItem label="Guides" align="start">
      <NavigationMenuLink href="#start">Getting started</NavigationMenuLink>
      <NavigationMenuLink href="#theming">Theming</NavigationMenuLink>
    </NavigationMenuItem>
    <NavigationMenuItem label="Reference" align="end">
      <NavigationMenuLink href="#components">Components</NavigationMenuLink>
      <NavigationMenuLink href="#tokens">Tokens</NavigationMenuLink>
    </NavigationMenuItem>
  </NavigationMenu>
  <p>Install the package, pick a theme and copy your first screen in five minutes.</p>
</Card>

<style>
  p { margin: var(--ca-space-4) 0 0; color: var(--ca-text-secondary); }
</style>
