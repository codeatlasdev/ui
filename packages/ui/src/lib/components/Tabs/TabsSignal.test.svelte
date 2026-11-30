<script lang="ts">
	import Button from "../Button/Button.svelte";
	import Tabs from "./Tabs.svelte";
	import TabsList from "./TabsList.svelte";
	import TabsTrigger from "./TabsTrigger.svelte";

	let { variant = "pill" }: { variant?: "pill" | "line" } = $props();
</script>

<Button variant="ghost">Before</Button>
<Tabs value="a" {variant}>
	<TabsList aria-label="Sections">
		<TabsTrigger value="a">Account</TabsTrigger>
		<TabsTrigger value="b">Password</TabsTrigger>
	</TabsList>
</Tabs>
