<script lang="ts">
	import { Menu } from "@lucide/svelte";
	import AppMenu from "./AppMenu.svelte";
	import type { WindowProbe } from "./plan.js";
	import TitleRow from "./TitleRow.svelte";

	const rows: [string, WindowProbe, boolean][] = [
		["macOS", { os: "macos" }, false],
		["Windows 11", { os: "windows" }, false],
		["Windows maximized", { os: "windows" }, true],
		["GNOME", { os: "linux", buttonLayout: "appmenu:minimize,maximize,close" }, false],
		["KDE, close at the start", { os: "linux", buttonLayout: "close:minimize,maximize" }, false],
		["Hyprland, Sway, i3", { os: "linux", tiling: true }, false],
	];
	const commands = [{ id: "new", label: "New window", shortcut: "Mod+N" }];
</script>

<div data-testid="matrix" style="width:640px;display:grid;gap:12px;padding:12px">
	{#each rows as [name, probe, maximized] (name)}
		<TitleRow {probe} {maximized}>
			{#snippet leading()}<button type="button" class="ca-icon-btn" aria-label="Sidebar" style="border:0;background:transparent;color:inherit;display:grid;place-items:center;width:28px;height:28px"><Menu size={16} aria-hidden="true" /></button>{/snippet}
			{#snippet title()}Atlas, {name}{/snippet}
			{#snippet trailing()}{#if probe.os !== "macos"}<AppMenu {commands} onselect={() => {}} />{/if}{/snippet}
		</TitleRow>
	{/each}
</div>
