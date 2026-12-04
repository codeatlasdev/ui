<script lang="ts">
	import Combobox from "../components/Combobox/Combobox.svelte";
	import DateField from "../components/Date/DateField.svelte";
	import NumberField from "../components/NumberField/NumberField.svelte";
	import PinInput from "../components/PinInput/PinInput.svelte";
	import Select from "../components/Select/Select.svelte";
	import TextArea from "../components/TextArea/TextArea.svelte";
	import TextField from "../components/TextField/TextField.svelte";

	let { error = "Required" }: { error?: string } = $props();
	const options = [
		{ value: "a", label: "Alpha" },
		{ value: "b", label: "Beta" },
	];
</script>

<TextField label="Name" {error} />
<TextArea label="Notes" {error} />
<NumberField label="Seats" {error} />
<Select label="Plan" {options} {error} />
<Combobox label="Owner" {options} {error} />
<DateField label="Due" {error} />
<PinInput label="Code" length={4} {error} />
