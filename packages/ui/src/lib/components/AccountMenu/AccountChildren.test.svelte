<script lang="ts">
	import DropdownMenuItem from "../DropdownMenu/DropdownMenuItem.svelte";
	import DropdownMenuSeparator from "../DropdownMenu/DropdownMenuSeparator.svelte";
	import AccountMenu from "./AccountMenu.svelte";

	let { onpick }: { onpick: (label: string) => void } = $props();
</script>

<AccountMenu name="Ana Lima" layout="sheet" theme={false} items={[{ label: "Settings", onclick: () => {} }]}>
	<DropdownMenuItem onclick={() => onpick("Billing")}>Billing</DropdownMenuItem>
	<DropdownMenuSeparator />
	<DropdownMenuItem onclick={() => onpick("Switch team")}>Switch team</DropdownMenuItem>
</AccountMenu>
