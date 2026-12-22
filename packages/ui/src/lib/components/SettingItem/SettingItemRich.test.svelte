<script lang="ts">
	import SettingItem from "./SettingItem.svelte";
</script>

<SettingItem href="/plan">
	{#snippet label()}Plan <span data-testid="badge">Active</span>{/snippet}
	{#snippet description()}Renews <strong>monthly</strong>{/snippet}
</SettingItem>
