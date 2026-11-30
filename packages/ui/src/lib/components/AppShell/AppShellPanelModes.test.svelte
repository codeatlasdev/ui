<script lang="ts">
	import { Home, Inbox, Settings, User } from "@lucide/svelte";
	import AppShellLayout from "./AppShellLayout.svelte";
	import type { NavModule, PanelOverride } from "./types.js";

	interface Props {
		pathname?: string;
		persistPanel?: boolean;
		navigateOnSelect?: boolean;
		panelForSingleItem?: boolean;
		autoCollapseBelow?: number;
		withHeader?: boolean;
		withFooter?: boolean;
		onNavigate?: (path: string) => void;
	}

	let {
		pathname = "/home/start",
		persistPanel = false,
		navigateOnSelect,
		panelForSingleItem,
		autoCollapseBelow,
		withHeader = false,
		withFooter = false,
		onNavigate,
	}: Props = $props();

	const modules: NavModule[] = [
		{
			id: "home",
			label: "Home",
			icon: Home,
			basePath: "/home",
			items: [
				{ id: "start", label: "Start", icon: Home, path: "/home/start" },
				{ id: "news", label: "News", icon: Home, path: "/home/news" },
				{ id: "tips", label: "Tips", icon: Home, path: "/home/tips" },
			],
		},
		{
			id: "inbox",
			label: "Inbox",
			icon: Inbox,
			basePath: "/inbox",
			items: [
				{ id: "all", label: "All mail", icon: Inbox, path: "/inbox/all" },
				{ id: "sent", label: "Sent mail", icon: Inbox, path: "/inbox/sent" },
				{ id: "drafts", label: "Drafts", icon: Inbox, path: "/inbox/drafts" },
			],
		},
		{
			id: "settings",
			label: "Settings",
			icon: Settings,
			basePath: "/settings",
			items: [{ id: "gen", label: "General", icon: Settings, path: "/settings/general" }],
		},
	];

	let panelOverride = $state<PanelOverride | null>(null);
	const account: PanelOverride = {
		id: "account",
		icon: User,
		label: "Account",
		content: accountBody,
	};
</script>

{#snippet accountBody()}
	<p class="account-body">Signed in as Ana</p>
{/snippet}

<AppShellLayout
	{modules}
	{pathname}
	{onNavigate}
	{persistPanel}
	{navigateOnSelect}
	{panelForSingleItem}
	{autoCollapseBelow}
	bind:panelOverride
	panelHeader={withHeader ? greeting : undefined}
	panelFooter={withFooter ? shortcuts : undefined}
>
	{#snippet railBottom()}
		<button type="button" class="avatar" onclick={() => (panelOverride = account)}>Avatar</button>
	{/snippet}
	<h1>Page</h1>
</AppShellLayout>

{#snippet greeting({ module }: { module: NavModule })}
	<span class="greeting">Good morning, Ana ({module.id})</span>
{/snippet}
{#snippet shortcuts({ module }: { module: NavModule })}
	<span class="shortcuts">Shortcuts of {module.id}</span>
{/snippet}
