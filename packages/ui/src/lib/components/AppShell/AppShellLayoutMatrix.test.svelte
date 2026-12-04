<script lang="ts">
	import { appModule, dashItem, docsItem, settingsModule, usersItem } from "../../../../tests/nav-fixtures";
	import SiteHeader from "../SiteHeader/SiteHeader.svelte";
	import AppShellLayout from "./AppShellLayout.svelte";
	import type { NavModule } from "./types.js";

	const modules: NavModule[] = [
		appModule([
			dashItem,
			{ ...docsItem, badge: 3 },
			{ label: "Admin", items: [{ ...usersItem, isNew: true }] },
		]),
		settingsModule,
	];
</script>

<!-- transform creates the containing block for the shell's position:fixed sidebar / bottom nav. -->
<div
	data-testid="matrix"
	style="position:relative;width:100vw;height:100vh;overflow:hidden;transform:translateZ(0)"
>
	<AppShellLayout {modules} pathname="/app/dashboard" persistPanel={false}>
		{#snippet header()}
			<SiteHeader />
		{/snippet}
		{#snippet brand()}
			<span style="font-weight:700">CA</span>
		{/snippet}
		<div style="padding:24px">
			<h1 style="margin:0 0 8px">Dashboard</h1>
			<p style="margin:0">Page content.</p>
		</div>
	</AppShellLayout>
</div>
