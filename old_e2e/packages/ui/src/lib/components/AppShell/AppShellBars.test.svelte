<script lang="ts">
	import { Bell, CircleHelp, Home, Inbox, Palette, Search, Settings } from "@lucide/svelte";
	import PageShell from "../PageShell/PageShell.svelte";
	import ActionBar, { type ActionBarItem } from "./ActionBar.svelte";
	import AppShellLayout from "./AppShellLayout.svelte";
	import LargeTitleHeader from "./LargeTitleHeader.svelte";
	import RailTooltip from "./RailTooltip.svelte";
	import ShellContext from "./ShellContext.svelte";
	import type { NavModule } from "./types.js";

	interface Props {
		pathname?: string;
		/** `actions`: an ActionBar in the mobile header; `large`: LargeTitleHeader; `plain`: the default header. */
		header?: "actions" | "large" | "plain";
		tooltips?: boolean;
		withContext?: boolean;
		elevated?: boolean;
		withH1?: boolean;
		/** The page's title comes from `PageShell title` instead of a bare `<h1>`. */
		shellTitle?: boolean;
		onAction?: (id: string) => void;
		onContext?: () => void;
	}

	let {
		pathname = "/m0/a",
		header = "plain",
		tooltips = false,
		withContext = false,
		elevated = false,
		withH1 = true,
		shellTitle = false,
		onAction,
		onContext,
	}: Props = $props();

	const modules: NavModule[] = [
		{
			id: "m0",
			label: "Inbox",
			fullLabel: "Shared inbox",
			description: "Everything your team has to answer today",
			shortcut: "G I",
			icon: Inbox,
			basePath: "/m0",
			items: [
				{ id: "a", label: "All", icon: Inbox, path: "/m0/a" },
				{ id: "b", label: "Mine", icon: Inbox, path: "/m0/b" },
			],
		},
		{
			id: "m1",
			label: "Home",
			icon: Home,
			basePath: "/m1",
			items: [{ id: "a", label: "Start", icon: Home, path: "/m1/a" }],
		},
	];
	const actions: ActionBarItem[] = [
		{ id: "search", label: "Search", icon: Search },
		{ id: "bell", label: "Notifications", icon: Bell },
		{ id: "settings", label: "Settings", icon: Settings },
		{ id: "help", label: "Help", icon: CircleHelp },
		{ id: "theme", label: "Theme", icon: Palette },
		{ id: "inbox", label: "Inbox", icon: Inbox },
		{ id: "home", label: "Home", icon: Home },
		{ id: "extras", label: "Extras", icon: Settings },
		{ id: "bell2", label: "Alerts", icon: Bell },
		{ id: "help2", label: "Guides", icon: CircleHelp },
		{ id: "search2", label: "Find", icon: Search },
		{ id: "theme2", label: "Colours", icon: Palette },
	].map((a) => ({ ...a, onclick: () => onAction?.(a.id) }));
</script>

{#snippet bar()}
	<ActionBar {actions}>
		{#snippet fixed()}<button type="button" class="avatar" aria-label="Account">A</button>{/snippet}
	</ActionBar>
{/snippet}
{#snippet large()}
	<LargeTitleHeader title="Inbox" />
{/snippet}
{#snippet ctx()}
	<ShellContext
		label="Acme Corp"
		caption="Admin"
		{elevated}
		elevatedLabel="Admin mode"
		aria-haspopup="dialog"
		onclick={() => onContext?.()}
	/>
{/snippet}

<AppShellLayout
	{modules}
	{pathname}
	persistPanel={false}
	railTooltip={tooltips ? RailTooltip : undefined}
	mobileHeaderActions={header === "actions" ? bar : undefined}
	mobileHeader={header === "large" ? large : true}
	context={withContext ? ctx : undefined}
>
	<PageShell title={shellTitle ? "Inbox" : undefined} description={shellTitle ? "Everything to answer today." : undefined}>
		{#if withH1 && !shellTitle}<h1>Inbox</h1>{/if}
		<div style="height: 2400px">Long page</div>
	</PageShell>
</AppShellLayout>
