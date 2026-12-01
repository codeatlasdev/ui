<script lang="ts">
	// The controls that draw their own focus edge today (#1464), mounted for real so focus-ring.svelte.test.ts
	// compares the computed ring before and after each moves to the one focus system.
	import Alert from "../components/Alert/Alert.svelte";
	import AudioPlayer from "../components/AudioPlayer/AudioPlayer.svelte";
	import ChipRow from "../components/Chip/ChipRow.svelte";
	import Chip from "../components/Chip/Chip.svelte";
	import ColorPicker from "../components/ColorPicker/ColorPicker.svelte";
	import CodeTabs from "../components/Docs/CodeTabs.svelte";
	import DocsSearch from "../components/Docs/DocsSearch.svelte";
	import TableOfContents from "../components/Docs/TableOfContents.svelte";
	import DocsShell from "../components/Docs/DocsShell.svelte";
	import InstallPrompt from "../components/InstallPrompt/InstallPrompt.svelte";
	import Lightbox from "../components/Lightbox/Lightbox.svelte";
	import MediaGrid from "../components/MediaGrid/MediaGrid.svelte";
	import MessageBubble from "../components/MessageBubble/MessageBubble.svelte";
	import NotificationBell from "../components/NotificationBell/NotificationBell.svelte";
	import PageShell from "../components/PageShell/PageShell.svelte";
	import PreviewStage from "../components/PreviewStage/PreviewStage.svelte";
	import Slider from "../components/Slider/Slider.svelte";
	import TextField from "../components/TextField/TextField.svelte";
	import SegmentedControl from "../components/ToggleGroup/SegmentedControl.svelte";
	import Combobox from "../components/Combobox/Combobox.svelte";
	import DateField from "../components/Date/DateField.svelte";
	import FileUpload from "../components/FileUpload/FileUpload.svelte";
	import NumberField from "../components/NumberField/NumberField.svelte";
	import PinInput from "../components/PinInput/PinInput.svelte";
	import Select from "../components/Select/Select.svelte";
	import TextArea from "../components/TextArea/TextArea.svelte";
	import MoneyInput from "../forms/MoneyInput.svelte";

	let { part, error = undefined }: { part: "forms" | "bubble" | "media" | "prose" | "docs" | "layers" | "notif" | "install" | "search" | "fields" | "docs-bar"; error?: string } = $props();
	let money = $state(1000);
	let seg = $state("a");
	let lightbox = $state(true);
	const toc: { text: string; id: string; depth: 2 | 3 }[] = [
		{ text: "One", id: "one", depth: 2 },
		{ text: "Two", id: "two", depth: 2 },
	];
	const items = [
		{ value: "a", label: "Alpha" },
		{ value: "b", label: "Beta" },
	];
	const png =
		"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8'><rect width='8' height='8' fill='%23888'/></svg>";
	const entries = [
		{ href: "/guide/start", title: "Getting started", section: "Guide", description: "Start", headings: [], text: "install" },
	];
</script>

{#if part === "forms"}
	<MoneyInput label="Amount" bind:value={money} allowNegative signToggle />
	<TextField label="Secret" type="password" revealable value="x" />
	<Slider label="Volume" value={40} />
	<Alert severity="info" closable title="Heads up">Body</Alert>
	<SegmentedControl bind:value={seg} {items} sizing="content" />
	<FileUpload label="Attach" />
	<div style="width:300px"><ChipRow label="Filter"><Chip label="All" onclick={() => {}} /><Chip label="Unread" onclick={() => {}} /></ChipRow></div>
{:else if part === "fields"}
	<TextField label="Name" {error} />
	<TextField label="Amount" {error} prefix="R$" />
	<TextArea label="Notes" {error} />
	<NumberField label="Seats" {error} />
	<Select label="Plan" options={items} {error} />
	<Combobox label="Owner" options={items} {error} />
	<DateField label="Due" {error} />
	<PinInput label="Code" length={4} {error} />
{:else if part === "bubble"}
	<MessageBubble direction="in" onquoteclick={() => {}} quoteLabel="Jump to quote">
		{#snippet quote()}Earlier{/snippet}
		Hello
	</MessageBubble>
	<MessageBubble direction="out" status="failed" onretry={() => {}}>Hi</MessageBubble>
	<MessageBubble direction="out" variant="solid">
		<AudioPlayer src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=" tone="inherit" variant="voice" />
	</MessageBubble>
{:else if part === "media"}
	<div style="width:360px">
		<MediaGrid label="Photos" items={[{ src: png, alt: "One" }, { src: png, alt: "Two" }]} />
	</div>
	<PreviewStage label="Preview" widths={[320, 640]} width={320} />
	<ColorPicker label="Colour" value="oklch(0.6 0.2 250)" />
{:else if part === "prose"}
	<div class="ca-prose">
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="ca-table-wrap" tabindex="0" role="region" aria-label="Wide table"><table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table></div>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="ca-code"><pre tabindex="0"><code>const a = 1;</code></pre></div>
	</div>
{:else if part === "docs"}
	<CodeTabs tabs={[{ label: "npm", code: "npm i" }, { label: "bun", code: "bun add" }]} />
	<TableOfContents headings={toc} />
	<TableOfContents variant="inline" headings={toc} />
{:else if part === "layers"}
	<Lightbox bind:open={lightbox} items={[{ src: png, alt: "One" }, { src: png, alt: "Two" }]} />
{:else if part === "notif"}
	<NotificationBell notifications={[{ id: "1", title: "Deploy", body: "ok" }]} onRead={() => {}} />
{:else if part === "docs-bar"}
	<div style="height:640px;width:100%;position:relative">
		<DocsShell
			sections={[{ id: "guide", label: "Guide", href: "/guide" }]}
			active="guide"
			groups={[{ label: "Start", items: [{ href: "/guide/intro", title: "Intro" }] }]}
			pathname="/guide/intro"
			headings={[]}
			searchIndex={[]}
			onnavigate={() => {}}
			pagerPlacement="bar"
			pager={{ prev: { href: "/guide/a", title: "Before" }, next: { href: "/guide/b", title: "After" } }}
		>
			{#snippet brand()}<strong>Acme</strong>{/snippet}
			<article><p>Content</p></article>
		</DocsShell>
	</div>
{:else if part === "search"}
	<DocsSearch open index={entries} onselect={() => {}} />
{:else}
	<InstallPrompt mode="ios" storageKey="ca-focus-ring-install" />
	<div style="width:240px">
		<PageShell title="Orders">
			{#snippet status()}{#each ["Open", "Paid", "Shipped", "Refunded", "Archived", "Escalated"] as l (l)}<span style="white-space:nowrap;padding-inline:24px">{l}</span>{/each}{/snippet}
			<p>Body</p>
		</PageShell>
	</div>
{/if}
