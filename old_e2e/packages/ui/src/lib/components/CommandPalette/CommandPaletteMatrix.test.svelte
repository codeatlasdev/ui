<script lang="ts">
	import { appModule, dashItem, docsItem, settingsModule, usersItem } from "../../../../tests/nav-fixtures";
	import Button from "../Button/Button.svelte";
	import type { NavModule } from "../AppShell/types.js";
	import CommandPalette from "./CommandPalette.svelte";

	const modules: NavModule[] = [appModule([dashItem, docsItem, usersItem]), settingsModule];

	let open = $state(false);
</script>

<div data-testid="matrix" style="padding:24px">
	<Button onclick={() => (open = true)}>Open</Button>
</div>

<CommandPalette {modules} bind:open onNavigate={() => {}} />
