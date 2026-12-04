<script lang="ts">
	import { Home, Inbox, Store } from "@lucide/svelte";
	import NavigationMenu from "./NavigationMenu.svelte";
	import NavigationMenuItem from "./NavigationMenuItem.svelte";
	import NavigationMenuLink from "./NavigationMenuLink.svelte";
	import NavigationMenuSection from "./NavigationMenuSection.svelte";

	interface Props {
		variant?: "default" | "pill";
		/** Push the bar to the right edge of the window. */
		edge?: boolean;
		/** A box narrower than the bar, like a docs demo frame on a phone (#1744). */
		narrow?: boolean;
		columns?: 1 | 2;
		labels?: "all" | "current";
		currentTone?: "error";
	}
	let { variant = "pill", edge = false, narrow = false, columns, labels, currentTone }: Props = $props();
</script>

<div class="bar" class:edge class:narrow>
	<NavigationMenu aria-label="Main" {variant} openDelay={0} closeDelay={0} {labels}>
		<NavigationMenuItem label="Sales" icon={Store} current badge={4} badgeTone={currentTone} badgeLabel={currentTone ? "4 overdue" : undefined} {columns}>
			<NavigationMenuSection title="Funnel">
				<NavigationMenuLink href="#deals" icon={Store} description="Stages and proposals" current>Deals</NavigationMenuLink>
				<NavigationMenuLink href="#inbox" icon={Inbox} description="Conversations" badge={7} badgeTone="error" badgeLabel="7 waiting">Inbox</NavigationMenuLink>
			</NavigationMenuSection>
			<NavigationMenuSection title="Offers">
				<NavigationMenuLink href="#plans" icon={Store} description="Plans and prices">Plans</NavigationMenuLink>
				<NavigationMenuLink href="#coupons" icon={Store} description="Discount codes">Coupons</NavigationMenuLink>
			</NavigationMenuSection>
		</NavigationMenuItem>
		<NavigationMenuItem label="Support" icon={Inbox}>
			<NavigationMenuSection title="Care">
				<NavigationMenuLink href="#tickets" icon={Inbox} description="Open tickets">Tickets</NavigationMenuLink>
			</NavigationMenuSection>
		</NavigationMenuItem>
		<NavigationMenuLink href="#home" icon={Home}>Home</NavigationMenuLink>
	</NavigationMenu>
</div>
<button type="button">After</button>

<style>
	.bar { margin-block: 20px; }
	.bar.edge { display: flex; justify-content: flex-end; }
	.bar.narrow { display: flex; width: 240px; }
</style>
