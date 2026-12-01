<script lang="ts">
	import Button from "../Button/Button.svelte";
	import Sheet from "../Sheet/Sheet.svelte";
	import PresenceList from "./PresenceList.svelte";

	const states = ["online", "idle", "offline"] as const;
	const people = Array.from({ length: 40 }, (_, i) => ({
		id: `p${i}`,
		name: `Person ${i + 1}`,
		state: states[i % 3],
	}));
	let open = $state(false);
</script>

<Button onclick={() => (open = true)}>Who is here</Button>
<Sheet bind:open title="People">
	<PresenceList {people} label="Everyone" />
</Sheet>
