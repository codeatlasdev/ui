<script lang="ts">
	import { Home } from "@lucide/svelte";
	import Alert from "../Alert/Alert.svelte";
	import AppShellLayout from "../AppShell/AppShellLayout.svelte";
	import type { NavModule } from "../AppShell/types.js";
	import PageShell from "./PageShell.svelte";

	let { width = "wide", contentMaxWidth }: { width?: "wide" | "reading"; contentMaxWidth?: string } = $props();
	const modules: NavModule[] = [
		{ id: "a", label: "A", icon: Home, basePath: "/a", items: [{ id: "1", label: "Calls", icon: Home, path: "/a/1" }] },
	];
</script>

<AppShellLayout {modules} pathname="/a/1" persistPanel={false} skipLink={false}>
	{#snippet banner()}
		<Alert severity="error" title="Session unlinked">Marketing was unlinked from WhatsApp.</Alert>
	{/snippet}
	<PageShell title="Calls" description="Voice calls of the session." {width} {contentMaxWidth}>
		<p class="probe-body">Body</p>
	</PageShell>
</AppShellLayout>
