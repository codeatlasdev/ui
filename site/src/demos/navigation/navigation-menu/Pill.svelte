<script lang="ts">
  import { NavigationMenu, NavigationMenuItem, NavigationMenuLink, NavigationMenuSection } from '@codeatlasdev/ui';
  import { House, Inbox, Store } from '@lucide/svelte';
</script>

<NavigationMenu aria-label="Main" variant="pill">
  <NavigationMenuLink href="#home" icon={House}>Home</NavigationMenuLink>
  <NavigationMenuItem label="Sales" icon={Store} current>
    <NavigationMenuSection title="Funnel">
      <NavigationMenuLink href="#deals" icon={Store} description="Stages and proposals" current>Deals</NavigationMenuLink>
      <NavigationMenuLink href="#inbox" icon={Inbox} description="Conversations" badge={7}>Inbox</NavigationMenuLink>
    </NavigationMenuSection>
    <NavigationMenuSection title="Offers">
      <NavigationMenuLink href="#plans" icon={Store} description="Plans and prices">Plans</NavigationMenuLink>
      <NavigationMenuLink href="#coupons" icon={Store} description="Discount codes">Coupons</NavigationMenuLink>
    </NavigationMenuSection>
  </NavigationMenuItem>
  <NavigationMenuItem label="Support" icon={Inbox} badge={3}>
    <NavigationMenuSection title="Care">
      <NavigationMenuLink href="#tickets" icon={Inbox} description="Open tickets">Tickets</NavigationMenuLink>
    </NavigationMenuSection>
  </NavigationMenuItem>
</NavigationMenu>
