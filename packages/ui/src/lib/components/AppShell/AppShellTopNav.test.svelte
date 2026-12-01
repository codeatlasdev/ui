<script lang="ts">
	import { Bell, Home, Inbox, Map as MapIcon, Search, Settings, Users } from "@lucide/svelte";
	import AppShellLayout from "./AppShellLayout.svelte";
	import TopNav from "./TopNav.svelte";
	import type { NavModule } from "./types.js";

	interface Props {
		pathname?: string;
		/** Index of a module that carries a count badge, and the count. */
		badges?: Record<number, number>;
		onNavigate?: (path: string) => void;
		navigation?: "top" | "rail";
		/** Wide controls at the end of the bar, to leave the modules little room. */
		squeeze?: boolean;
	}

	let { pathname = "/m0/a", badges = {}, onNavigate, navigation = "top", squeeze = false }: Props = $props();

	const icons = [Inbox, MapIcon, Users, Settings, Bell, Search, Home, Inbox, MapIcon, Users];
	const modules: NavModule[] = $derived(
		Array.from({ length: 10 }, (_, i) => ({
			id: `m${i}`,
			label: `Module ${i}`,
			icon: icons[i],
			basePath: `/m${i}`,
			primary: i < 6,
			moreOnly: i >= 8,
			badge: badges[i],
			items: [{ id: "a", label: "A", icon: Inbox, path: `/m${i}/a` }],
		}))
	);
</script>

<AppShellLayout {modules} {pathname} {onNavigate} {navigation} persistPanel={false}>
	{#snippet brand()}<span class="brand">Acme</span>{/snippet}
	{#snippet header()}
		<TopNav {modules}>
			{#snippet brand()}<span class="brand">Acme</span>{/snippet}
			{#snippet actions()}<button type="button" aria-label="Search" style:width={squeeze ? "360px" : undefined}>S</button>{/snippet}
		</TopNav>
	{/snippet}
	<h1 data-testid="page">Page</h1>
</AppShellLayout>
