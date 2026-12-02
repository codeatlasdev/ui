<script lang="ts">
	import Button from "../../components/Button/Button.svelte";
	import IconButton from "../../components/Button/IconButton.svelte";
	import Checkbox from "../../components/Checkbox/Checkbox.svelte";
	import NumberField from "../../components/NumberField/NumberField.svelte";
	import Pagination from "../../components/Pagination/Pagination.svelte";
	import RadioGroup from "../../components/RadioGroup/RadioGroup.svelte";
	import SearchField from "../../components/SearchField/SearchField.svelte";
	import Select from "../../components/Select/Select.svelte";
	import SkipLink from "../../components/SkipLink/SkipLink.svelte";
	import Slider from "../../components/Slider/Slider.svelte";
	import Switch from "../../components/Switch/Switch.svelte";
	import Tabs from "../../components/Tabs/Tabs.svelte";
	import TabsList from "../../components/Tabs/TabsList.svelte";
	import TabsTrigger from "../../components/Tabs/TabsTrigger.svelte";
	import TextArea from "../../components/TextArea/TextArea.svelte";
	import TextField from "../../components/TextField/TextField.svelte";
	import Toggle from "../../components/Toggle/Toggle.svelte";

	// One of each interactive library component, defaults only (#1618): what a screen built from the library
	// gives the target-size detector under a coarse pointer. `small` adds a custom button that is too small.
	let { small = false }: { small?: boolean } = $props();
	const options = [
		{ value: "a", label: "Alpha" },
		{ value: "b", label: "Beta" },
	];
</script>

<SkipLink />
<main id="main">
	<Button>Save</Button>
	<IconButton aria-label="Settings"><svg aria-hidden="true" width="16" height="16"></svg></IconButton>
	<TextField label="Name" />
	<TextArea label="Notes" />
	<SearchField label="Search" />
	<NumberField label="Seats" />
	<Select label="Plan" {options} />
	<Checkbox label="Accept" />
	<Switch label="Alerts" />
	<RadioGroup aria-label="Size" items={options} value="a" />
	<Slider label="Volume" value={30} />
	<Toggle label="Bold">B</Toggle>
	<Tabs value="a">
		<TabsList>
			<TabsTrigger value="a">Account</TabsTrigger>
			<TabsTrigger value="b">Plan</TabsTrigger>
		</TabsList>
	</Tabs>
	<Pagination count={50} />
	{#if small}
		<button id="custom-small" style="width: 24px; height: 24px; padding: 0" aria-label="Pin">p</button>
	{/if}
</main>
