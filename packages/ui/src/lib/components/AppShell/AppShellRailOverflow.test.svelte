<script lang="ts">
	import { Bell, Home, Inbox, Map as MapIcon, Search, Settings, Users } from "@lucide/svelte";
	import AppShellLayout from "./AppShellLayout.svelte";
	import RailMore from "./RailMore.svelte";
	import type { NavModule } from "./types.js";

	interface Props {
		pathname?: string;
		more?: boolean;
		grouped?: boolean;
		count?: number;
		onNavigate?: (path: string) => void;
	}

	let { pathname = "/m0/a", more = false, grouped = false, count = 10, onNavigate }: Props = $props();

	const icons = [Inbox, MapIcon, Users, Settings, Bell, Search, Home, Inbox, MapIcon, Users];
	const modules: NavModule[] = $derived(
		Array.from({ length: count }, (_, i) => ({
			id: `m${i}`,
			label: `Module ${i}`,
			icon: icons[i % icons.length],
			basePath: `/m${i}`,
			group: grouped ? (i < 3 ? "Work" : i < 7 ? "Tools" : "Admin") : undefined,
			badge: i === 9 ? 4 : undefined,
			shortcut: i === 9 ? "G 9" : undefined,
			items: [{ id: "a", label: "A", icon: Inbox, path: `/m${i}/a` }],
		}))
	);
</script>

<AppShellLayout {modules} {pathname} {onNavigate} railOverflow={more ? RailMore : undefined} persistPanel={false}>
	{#snippet railTop()}
		<button type="button" class="before">Before</button>
	{/snippet}
	<h1>Page</h1>
</AppShellLayout>
