<script lang="ts">
	// The page of one demo: the demo, then its code, then what it is made of. The options and the address live here.
	import { announce, colorScheme, CopyButton, StickyActions } from "@codeatlasdev/ui";
	import { type Component, onMount, type Snippet, tick, untrack } from "svelte";
	import type { IndexEntry } from "../../../../packages/ui/scripts/index-build";
	import type { GalleryItem } from "~/lib/gallery-items";
	import { type AnatomyPart, buildPrompt, type ItemRecord } from "~/lib/item-tabs";
	import { loadDemo } from "./demo-loader";
	import ItemAbout from "./ItemAbout.svelte";
	import ItemCode from "./ItemCode.svelte";
	import ItemHead from "./ItemHead.svelte";
	import ItemOptions from "./ItemOptions.svelte";
	import ItemStage from "./ItemStage.svelte";
	import ShareButton from "./ShareButton.svelte";
	import { Trail } from "./item-trail.svelte";
	import { copyText, parsePicks } from "./picks";
	import type { StageScheme } from "./stage-protocol";

	interface Props {
		item: GalleryItem;
		/** Ids previous and next walk, in gallery order. */
		order: string[];
		/** Known ids, for `?pick=`. */
		known: string[];
		presets: { value: string; label: string }[];
		record: ItemRecord;
		/** Index facets the prompt reads (keyboard, reduced motion). */
		entry?: IndexEntry;
		anatomy?: AnatomyPart[];
		related?: { id: string; title: string; path: string }[];
		source: string;
		/** The source, highlighted when the site is built. */
		listing: Snippet;
		/** Height of the demo on a phone and on a desktop, when it is taller than the stage: kept free while it loads. */
		room?: number[];
	}
	let { item, order, known, presets, record, entry, anatomy = [], related = [], source, listing, room }: Props = $props();

	/** `?tab=` named a tab of the old page; its content is a section of this one. */
	const SECTIONS: Record<string, string> = { code: "code", prompt: "ai", anatomy: "built-with" };
	const WIDTHS = [390, 768, 1280];

	let width = $state<number | "fill">("fill");
	let scheme = $state<StageScheme>();
	let preset = $state("");
	let Demo = $state<Component | null>(null);
	let failed = $state(false);
	let cycle = $state(0);
	let picked = $state(false);

	const trail = new Trail(untrack(() => item.id), untrack(() => order));
	const label = $derived(`${item.title} at ${width === "fill" ? "full width" : `${width} pixels`}`);
	const prompt = $derived(buildPrompt(record, entry));
	const pickText = $derived(copyText([{ id: item.id, title: item.title }]));

	function togglePick() {
		picked = !picked;
		const params = new URLSearchParams(location.search);
		const ids = parsePicks(params.get("pick"), new Set(known)).filter((p) => p !== item.id);
		if (picked) ids.push(item.id);
		if (ids.length) params.set("pick", ids.sort().join(","));
		else params.delete("pick");
		const qs = params.toString();
		history.replaceState(history.state, "", `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`);
		announce(picked ? `Added #${item.id} to the list` : `Removed #${item.id} from the list`);
	}
	function replay() {
		cycle++;
		announce("Replaying");
	}
	// Arrows step through the demos, unless what has the focus uses them: the demo itself or a row of choices.
	function onkeydown(e: KeyboardEvent) {
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		const el = e.target as HTMLElement | null;
		if (el?.closest?.('input,textarea,select,[contenteditable],[role="radiogroup"],[role="listbox"],.iv-frame'))
			return;
		const id = e.key === "ArrowLeft" ? trail.prev : e.key === "ArrowRight" ? trail.next : undefined;
		if (!id) return;
		e.preventDefault();
		trail.open(id);
	}

	onMount(() => {
		const params = new URLSearchParams(location.search);
		picked = parsePicks(params.get("pick"), new Set(known)).includes(item.id);
		const w = Number(params.get("w"));
		if (WIDTHS.includes(w)) width = w;
		const s = params.get("scheme");
		scheme = s === "light" || s === "dark" ? s : colorScheme.resolved === "dark" ? "dark" : "light";
		preset = params.get("preset") ?? "";
		const section = SECTIONS[params.get("tab") ?? ""];
		const path = item.path as string;
		loadDemo(path)
			.then(
				(demo) => (Demo = demo),
				() => (failed = true)
			)
			.then(tick)
			.then(() => section && document.getElementById(section)?.scrollIntoView());
	});

	// The view is in the address, so it can be shared as it is.
	$effect(() => {
		if (!scheme) return;
		const params = new URLSearchParams(location.search);
		params.set("w", String(width));
		params.set("scheme", scheme);
		if (preset) params.set("preset", preset);
		else params.delete("preset");
		history.replaceState(history.state, "", `${location.pathname}?${params}${location.hash}`);
	});
</script>

<svelte:window {onkeydown} />

<div class="iv">
	<ItemHead {item} {trail}>
		{#snippet actions()}
			<CopyButton value={source} label="Copy code" variant="filled" />
			<span data-testid="viewer-prompt" data-value={prompt}>
				<CopyButton value={prompt} label="Copy AI prompt" variant="outlined" toast="Prompt copied" />
			</span>
			<ShareButton title={item.title} />
		{/snippet}
	</ItemHead>

	<div class="iv__demo">
		<ItemStage demo={Demo} path={item.path} {label} {failed} {scheme} {preset} {width} {cycle} {room} />
		<ItemOptions bind:scheme bind:preset bind:width {presets} motion={item.motion} onreplay={replay} />
	</div>
	<p class="iv__summary">{item.summary}</p>

	<ItemCode {source} {listing} {prompt} {picked} {pickText} onpick={togglePick} />
	<ItemAbout parts={anatomy} spec={record.spec} docs={item.docs} {related} />

	<StickyActions align="stretch" class="iv__bar">
		<ShareButton title={item.title} />
		<CopyButton value={source} label="Copy code" variant="filled" />
		<CopyButton value={prompt} label="Copy AI prompt" variant="outlined" toast="Prompt copied" />
	</StickyActions>
</div>

<style>
	.iv {
		--iv-max-w: 64rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-8);
		inline-size: 100%;
		max-inline-size: var(--iv-max-w);
		margin-inline: auto;
		min-width: 0;
	}
	/* The shell's top padding is for a page that opens on a title; here the row above it is already tall. */
	@media (max-width: 899.98px) {
		.iv {
			margin-block-start: calc(var(--ca-space-4) * -1);
		}
	}
	.iv__demo {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-3);
		margin-block-start: calc(var(--ca-space-5) * -1);
	}
	.iv__summary {
		max-width: 46rem;
		margin: calc(var(--ca-space-4) * -1) 0 0;
		color: var(--ca-text-secondary);
		text-wrap: pretty;
	}
	/* A demo's own bottom bar must not lift ours into the middle of the screen. */
	.iv :global(.iv__bar) {
		bottom: 0;
	}
	@media (min-width: 900px) {
		.iv :global(.iv__bar) {
			display: none;
		}
	}
</style>
