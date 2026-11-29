<script lang="ts">
	import { FilePlus, Home } from "@lucide/svelte";
	import type { NavModule } from "../AppShell/types.js";
	import CommandPalette, { type PaletteCommand } from "./CommandPalette.svelte";
	import CommandPaletteTrigger from "./CommandPaletteTrigger.svelte";

	let { ran = () => {} }: { ran?: (id: string) => void } = $props();
	let open = $state(false);

	const modules: NavModule[] = [
		{
			id: "general",
			label: "General",
			icon: Home,
			basePath: "/",
			items: [{ id: "home", label: "Home", icon: Home, path: "/" }],
		},
	];
	// Two actions with the same label in different groups (#1137), one found only by a keyword.
	const commands: PaletteCommand[] = [
		{ id: "sale", label: "New", group: "Sales", icon: FilePlus, keywords: ["proposal"], run: () => ran("sale") },
		{ id: "purchase", label: "New", group: "Purchases", run: () => ran("purchase") },
	];
</script>

<CommandPaletteTrigger onclick={() => (open = true)} />
<CommandPalette bind:open {modules} {commands} onNavigate={() => {}} />
