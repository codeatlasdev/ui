<script lang="ts">
	import { Home, Inbox, Settings, Users } from "@lucide/svelte";
	import AppShellLayout from "./AppShellLayout.svelte";
	import { SidebarNav } from "../../shell/sidebar.js";
	import type { NavModule } from "./types.js";

	interface Props {
		pathname?: string;
		surface?: "inset" | "flush" | "floating";
		onNavigate?: (path: string) => void;
	}
	let { pathname = "/sales/deals", surface = "inset", onNavigate }: Props = $props();

	const modules: NavModule[] = [
		{ id: "home", label: "Home", icon: Home, basePath: "/home", items: [{ id: "home", label: "Home", icon: Home, path: "/home" }] },
		{
			id: "sales",
			label: "Sales",
			icon: Users,
			basePath: "/sales",
			items: [
				{ id: "deals", label: "Deals", icon: Users, path: "/sales/deals" },
				{ id: "contacts", label: "Contacts", icon: Users, path: "/sales/contacts" },
				{ label: "Offers", items: [{ id: "promos", label: "Promotions", icon: Inbox, path: "/sales/promos" }] },
			],
		},
		{
			id: "settings",
			label: "Settings",
			icon: Settings,
			basePath: "/settings",
			items: [
				{ id: "team", label: "Team", icon: Users, path: "/settings/team" },
				{ id: "billing", label: "Billing", icon: Settings, path: "/settings/billing" },
			],
		},
	];
</script>

<AppShellLayout {modules} {pathname} {onNavigate} navigation={SidebarNav} sidebarSurface={surface} persistPanel={false}>
	{#snippet brand()}<span>Acme</span>{/snippet}
	<h1>Page</h1>
</AppShellLayout>
