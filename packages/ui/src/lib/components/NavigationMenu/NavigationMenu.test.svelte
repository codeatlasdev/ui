<script lang="ts">
	import { House, Store, Users } from "@lucide/svelte";
	import NavigationMenu from "./NavigationMenu.svelte";
	import NavigationMenuItem from "./NavigationMenuItem.svelte";
	import NavigationMenuLink from "./NavigationMenuLink.svelte";
</script>

<NavigationMenu variant="pill" aria-label="Main">
	<NavigationMenuLink href="/" icon={House} current>Home</NavigationMenuLink>
	<NavigationMenuItem label="Sales" icon={Store}>
		<NavigationMenuLink href="/leads" icon={Users} description="Every open lead">Leads</NavigationMenuLink>
	</NavigationMenuItem>
</NavigationMenu>
