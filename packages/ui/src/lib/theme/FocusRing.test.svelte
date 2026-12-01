<script lang="ts">
	// Every element whose own focus rule moves to the one focus system in base.css (#1229), mounted for
	// real, so focus-ring.svelte.test.ts can compare the computed ring with a baseline taken before.
	import { CalendarDate } from "@internationalized/date";
	import { Time } from "@internationalized/date";
	import { Search } from "@lucide/svelte";
	import ShellBrand from "../components/AppShell/ShellBrand.svelte";
	import Checkbox from "../components/Checkbox/Checkbox.svelte";
	import ChipGroup from "../components/ChipGroup/ChipGroup.svelte";
	import ColorField from "../components/ColorField/ColorField.svelte";
	import RadioGroup from "../components/RadioGroup/RadioGroup.svelte";
	import Rating from "../components/Rating/Rating.svelte";
	import Switch from "../components/Switch/Switch.svelte";
	import AudioPlayer from "../components/AudioPlayer/AudioPlayer.svelte";
	import Button from "../components/Button/Button.svelte";
	import IconButton from "../components/Button/IconButton.svelte";
	import Calendar from "../components/Date/Calendar.svelte";
	import DatePicker from "../components/Date/DatePicker.svelte";
	import DateRangePicker from "../components/Date/DateRangePicker.svelte";
	import MonthPicker from "../components/Date/MonthPicker.svelte";
	import TimePicker from "../components/Date/TimePicker.svelte";
	import Dialog from "../components/Dialog/Dialog.svelte";
	import DocsShell from "../components/Docs/DocsShell.svelte";
	import LinkCard from "../components/Docs/LinkCard.svelte";
	import Surface from "../components/Surface/Surface.svelte";
	import SegmentedControl from "../components/ToggleGroup/SegmentedControl.svelte";
	import ToggleGroup from "../components/ToggleGroup/ToggleGroup.svelte";

	let { part }: { part: "inline" | "dialog" | "range" | "month" | "time" | "docs" | "controls" } = $props();
	let date = $state(new CalendarDate(2026, 3, 15));
	let dialogOpen = $state(true);
	let rangeOpen = $state(true);
	let monthOpen = $state(true);
	let timeOpen = $state(true);
	let on = $state(false);
	let radio = $state("a");
	let card = $state("a");
	let chip = $state("a");
	let stars = $state(2);
	let color = $state("#336699");
	let seg = $state("a");
	let tg = $state("a");
	const items = [
		{ value: "a", label: "Alpha" },
		{ value: "b", label: "Beta" },
	];
</script>

{#if part === "inline"}
	<Button>Save</Button>
	<IconButton aria-label="Search"><Search size={16} /></IconButton>
	<ShellBrand href="/" label="Acme"><strong>A</strong></ShellBrand>
	<LinkCard href="/x" title="Guide" />
	<DatePicker label="Due" bind:value={date} clearable />
	<Calendar bind:value={date} />
	<SegmentedControl bind:value={seg} {items} />
	<ToggleGroup type="single" bind:value={tg} {items} />
	<AudioPlayer src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=" />
	<Surface interactive tabindex={0}>Tile</Surface>
{:else if part === "dialog"}
	<Dialog bind:open={dialogOpen} title="Edit"><p>Body</p></Dialog>
{:else if part === "range"}
	<DateRangePicker label="Period" bind:open={rangeOpen} presets />
{:else if part === "month"}
	<MonthPicker label="Month" bind:open={monthOpen} />
{:else if part === "time"}
	<TimePicker label="Start" bind:open={timeOpen} value={new Time(9, 0)} />
{:else if part === "controls"}
	<Checkbox label="Accept" bind:checked={on} />
	<Switch label="Alerts" bind:checked={on} />
	<RadioGroup bind:value={radio} items={items} aria-label="Pick" />
	<RadioGroup bind:value={card} variant="cards" items={items.map((i) => ({ ...i, description: "More" }))} aria-label="Cards" />
	<ChipGroup bind:value={chip} {items} label="Chips" />
	<Rating label="Service" bind:value={stars} />
	<ColorField label="Brand" bind:value={color} />
{:else}
	<div style="height:640px;width:100%;position:relative">
		<DocsShell
			sections={[{ id: "guide", label: "Guide", href: "/guide" }]}
			active="guide"
			groups={[{ label: "Start", items: [{ href: "/guide/intro", title: "Intro" }] }]}
			pathname="/guide/intro"
			headings={[]}
			searchIndex={[]}
			onnavigate={() => {}}
			pager={{ prev: { href: "/guide/a", title: "Before" }, next: { href: "/guide/b", title: "After" } }}
		>
			{#snippet brand()}<strong>Acme</strong>{/snippet}
			{#snippet actions()}<a href="/gh">GitHub</a><button type="button">Theme</button>{/snippet}
			<article><p>Content</p></article>
		</DocsShell>
	</div>
{/if}
