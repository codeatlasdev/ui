<script lang="ts">
	import { longpress } from "../../actions/longpress.js";
	import { createMenu, type MenuEntry } from "./menu.svelte.js";
	import MenuHost from "./MenuHost.svelte";
	import { Pencil } from "@lucide/svelte";

	interface Props {
		log?: string[];
		longPressDelay?: number;
	}
	let { log = [], longPressDelay = 500 }: Props = $props();

	const menu = createMenu();
	let pinned = $state(false);
	const items = (who: string): MenuEntry[] => [
		{ label: "Rename", icon: Pencil, shortcut: "Mod+Shift+R", onselect: () => log.push(`rename ${who}`) },
		{ label: "Pinned", checked: pinned, onselect: (c) => { pinned = c ?? false; log.push(`pinned ${c}`); } },
		{
			label: "Move to",
			children: [{ label: "Archive", onselect: () => log.push(`archive ${who}`) }],
		},
		{ label: "Locked", disabled: true },
		{ sep: true },
		{ label: "Delete", variant: "destructive", shortcut: "Delete", onselect: () => log.push(`delete ${who}`) },
	];
</script>

<div
	role="group"
	aria-label="Explorer"
	data-testid="area"
	class="area"
	oncontextmenu={(e) => menu.open(e, items("area"))}
	use:longpress={{ duration: longPressDelay, pointerTypes: ["touch"] }}
	onlongpress={(e) => menu.open(e.detail, items("touch"))}
>
	Right-click me
</div>
<button type="button" onclick={(e) => menu.open(e, items("button"))}>More</button>
<button type="button">After</button>
<MenuHost {menu} />
<output data-testid="pinned">{pinned}</output>

<style>
	:global(.area) { inline-size: 300px; block-size: 160px; margin: 40px; }
</style>
