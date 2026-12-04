<script lang="ts">
	import { Bell, Shield, User } from "@lucide/svelte";
	import CardListSkeleton from "./CardListSkeleton.svelte";
	import ListSkeleton from "./ListSkeleton.svelte";
	import SettingGroup from "./SettingGroup.svelte";
	import SettingItem from "./SettingItem.svelte";

	let {
		mode = "group",
		icons = true,
		description = false,
		onopen,
	}: {
		mode?: "group" | "skeleton" | "card-skeleton" | "flat";
		icons?: boolean;
		description?: boolean;
		onopen?: (name: string) => void;
	} = $props();

	const rows = [
		{ label: "Account", icon: User },
		{ label: "Notifications", icon: Bell },
		{ label: "Privacy", icon: Shield },
	];
</script>

{#snippet row(r: (typeof rows)[number])}
	<SettingItem
		label={r.label}
		description={description ? "A second line of help text" : undefined}
		onclick={() => onopen?.(r.label)}
	>
		{#snippet icon()}
			{#if icons}<r.icon size={18} />{/if}
		{/snippet}
	</SettingItem>
{/snippet}

{#if mode === "group"}
	<SettingGroup label="Settings">
		{#each rows as r (r.label)}{@render row(r)}{/each}
		<SettingItem label="Help center" href="#help" />
	</SettingGroup>
{:else if mode === "flat"}
	<div data-testid="flat">
		{#each rows as r (r.label)}{@render row(r)}{/each}
	</div>
{:else if mode === "skeleton"}
	<ListSkeleton rows={3} {description} icon={icons} />
{:else}
	<CardListSkeleton rows={3} {description} icon={icons} />
{/if}
