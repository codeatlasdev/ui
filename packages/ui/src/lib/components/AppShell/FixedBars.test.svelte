<script lang="ts">
	import { Home, Inbox } from "@lucide/svelte";
	import { fixedBar } from "../../stores/bar-insets.svelte.js";
	import Button from "../Button/Button.svelte";
	import StickyActions from "../StickyActions/StickyActions.svelte";
	import Toaster from "../Toast/Toaster.svelte";
	import BottomNav from "./BottomNav.svelte";
	import type { NavModule } from "./types.js";

	interface Props {
		nav?: boolean;
		/** Height of the fixed top bar in px; 0 renders none. */
		topBar?: number;
	}
	let { nav = true, topBar = 0 }: Props = $props();

	const modules: NavModule[] = [
		{ id: "a", label: "Home", icon: Home, basePath: "/a", items: [{ id: "x", label: "X", icon: Home, path: "/a/x" }] },
		{ id: "b", label: "Inbox", icon: Inbox, basePath: "/b", items: [{ id: "x", label: "X", icon: Inbox, path: "/b/x" }] },
	];
</script>

{#if topBar > 0}
	<div
		data-testid="top-bar"
		{@attach fixedBar("top")}
		style="position: fixed; inset: 0 0 auto 0; height: {topBar}px; z-index: var(--ca-z-nav); background: var(--ca-chrome-surface);"
	>
		<button type="button">Menu</button>
	</div>
{/if}
<div style="height: 2400px; padding-bottom: var(--ca-inset-bottom, 0px);">content</div>
<StickyActions>
	<Button variant="ghost">Cancel</Button>
	<Button variant="filled">Save</Button>
</StickyActions>
{#if nav}
	<BottomNav {modules} activeIndex={0} />
{/if}
<Toaster />
