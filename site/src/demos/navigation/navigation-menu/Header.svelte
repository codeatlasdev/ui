<script lang="ts">
  import { Card, NavigationMenu, NavigationMenuItem, NavigationMenuLink } from '@codeatlasdev/ui';
</script>

<Card title="Northwind" headingLevel={3} full>
  <NavigationMenu aria-label="Main">
    <NavigationMenuItem label="Products">
      <NavigationMenuLink href="#analytics" description="Dashboards and scheduled reports">Analytics</NavigationMenuLink>
      <NavigationMenuLink href="#automation" description="Rules that run on events">Automation</NavigationMenuLink>
      <NavigationMenuLink href="#integrations" description="Connect the tools you already use">Integrations</NavigationMenuLink>
    </NavigationMenuItem>
    <NavigationMenuItem label="Resources">
      <NavigationMenuLink href="#docs">Documentation</NavigationMenuLink>
      <NavigationMenuLink href="#guides">Guides</NavigationMenuLink>
      <NavigationMenuLink href="#changelog">Changelog</NavigationMenuLink>
    </NavigationMenuItem>
    <NavigationMenuLink href="#pricing" current>Pricing</NavigationMenuLink>
    <NavigationMenuLink href="#contact">Contact</NavigationMenuLink>
  </NavigationMenu>
  <p>Dashboards, reports and rules for a team that ships every week.</p>
</Card>

<style>
  p { margin: var(--ca-space-4) 0 0; color: var(--ca-text-secondary); }
</style>
