<script lang="ts">
	import {
		announce,
		Button,
		Checkbox,
		Chip,
		CopyButton,
		ScrollRow,
		SearchField,
		SegmentedControl,
		Sheet,
		StickyActions,
	} from "@codeatlasdev/ui";
	import { ArrowUpRight, LayoutGrid, Rows3, SlidersHorizontal, X } from "@lucide/svelte";
	import { onMount } from "svelte";
	import type { IndexEntry } from "../../../../packages/ui/scripts/index-build";
	import {
		chipCounts,
		FILTER_FACETS,
		type FilterFacet,
		type Filters,
		haystack,
		parseFilters,
		searchIndex,
		writeFilters,
	} from "../../../../packages/ui/scripts/index-search";
	import type { GalleryItem } from "~/lib/gallery-items";
	import { viewerHref } from "~/lib/gallery-items";
	import { ensureDemoSession } from "./demo-session";
	import GalleryPreview from "./GalleryPreview.svelte";
	import PageThumb from "./PageThumb.svelte";
	import { copyText, parsePicks, safeCallback } from "./picks";

	interface Props {
		elements: GalleryItem[];
		groups: string[];
		/** `api/v1/index.json` entries: published facets only. Full pages have no entry. */
		entries: IndexEntry[];
		/** Under the lead: the site's journey (Astro passes the `intro` slot as this snippet). */
		intro?: import("svelte").Snippet;
	}
	let { elements, groups, entries, intro }: Props = $props();

	const FACET_TITLES: Record<FilterFacet, string> = {
		kind: "Kind",
		subtype: "Subtype",
		style: "Style",
		motion: "Motion",
		interaction: "Interaction",
		layout: "Layout",
		colorMode: "Colour mode",
		density: "Density",
		tech: "Tech",
		cost: "Cost",
		component: "Component",
	};
	/** `component` has ~200 values: it is reached through the search words, not a list. */
	const LIST_FACETS = FILTER_FACETS.filter((f) => f !== "component");
	/** A facet list shows this many values until "Show all". */
	const SHORT = 6;
	const pageCount = $derived(elements.filter((e) => e.kind === "page").length);

	let query = $state("");
	let group = $state("all");
	let filters = $state<Filters>({});
	let sheetOpen = $state(false);
	let expanded = $state<Partial<Record<FilterFacet, boolean>>>({});
	let density = $state<"comfortable" | "compact">("comfortable");
	let picks = $state<string[]>([]);
	let callback = $state<string | null>(null);
	let scheme = $state<"light" | "dark">("dark");

	const known = $derived(new Set(elements.map((e) => e.id)));
	const byId = $derived(new Map(elements.map((e) => [e.id, e])));

	const entryHay = new Map(entries.map((e) => [e.id, haystack(e)]));
	// Pages have no index entry; they match the words of their own card and no facet.
	const pageHay = $derived(
		new Map(
			elements
				.filter((e) => e.kind === "page")
				.map((e) => [
					e.id,
					`${e.title} ${e.summary} ${e.tags.join(" ")} ${e.components.join(" ")}`.toLowerCase(),
				])
		)
	);
	const facetActive = $derived(FILTER_FACETS.some((f) => filters[f]?.length));
	const activeCount = $derived(FILTER_FACETS.reduce((n, f) => n + (filters[f]?.length ?? 0), 0));
	/** Entries that pass the words and every chosen facet, best match first. */
	const hits = $derived(searchIndex(entries, { query, filters, haystacks: entryHay }));
	const hitRank = $derived(new Map(hits.map((e, i) => [e.id, i])));
	const counts = $derived(chipCounts(entries, { query, filters, haystacks: entryHay }));
	const words = $derived(query.toLowerCase().split(/\s+/).filter(Boolean));
	/** Everything the words and facets let through, in every group: the group row counts from it. */
	const matching = $derived(
		elements.filter((e) =>
			e.kind === "page"
				? !facetActive && words.every((w) => pageHay.get(e.id)?.includes(w))
				: hitRank.has(e.id)
		)
	);
	const visible = $derived.by(() => {
		const list = matching.filter((e) => group === "all" || e.group === group);
		// With words the best match leads; without, the catalog order stays.
		return words.length
			? list.sort((a, b) => (hitRank.get(a.id) ?? -1) - (hitRank.get(b.id) ?? -1))
			: list;
	});
	const groupCounts = $derived(
		matching.reduce((m, e) => m.set(e.group, (m.get(e.group) ?? 0) + 1), new Map<string, number>())
	);
	const sorted = $derived([...picks].sort());
	const picked = $derived(new Set(picks));
	const text = $derived(
		copyText(
			sorted.flatMap((id) => {
				const e = byId.get(id);
				return e ? [{ id, title: e.title }] : [];
			})
		)
	);
	const anything = $derived(facetActive || words.length > 0 || group !== "all");

	function toggle(id: string, on: boolean) {
		picks = on ? [...picks.filter((p) => p !== id), id] : picks.filter((p) => p !== id);
		announce(`${picks.length} picked`);
		const url = new URL(location.href);
		if (picks.length) url.searchParams.set("pick", [...picks].sort().join(","));
		else url.searchParams.delete("pick");
		history.replaceState(history.state, "", url);
	}

	function clearPicks() {
		for (const id of [...picks]) toggle(id, false);
	}

	/** Facets, words and group live in the URL, so every filter combination is a shareable link. */
	function syncUrl() {
		const url = new URL(location.href);
		writeFilters(url.searchParams, filters);
		if (query.trim()) url.searchParams.set("q", query.trim());
		else url.searchParams.delete("q");
		if (group !== "all") url.searchParams.set("group", group);
		else url.searchParams.delete("group");
		history.replaceState(history.state, "", url);
	}

	function toggleValue(facet: FilterFacet, value: string) {
		const has = filters[facet] ?? [];
		filters = {
			...filters,
			[facet]: has.includes(value) ? has.filter((v) => v !== value) : [...has, value],
		};
		syncUrl();
	}

	function pickGroup(g: string) {
		group = g;
		syncUrl();
	}

	function clearAll() {
		filters = {};
		query = "";
		group = "all";
		syncUrl();
	}

	function sendToAi() {
		if (callback) location.href = `${callback}${callback.includes("?") ? "&" : "?"}ids=${sorted.join(",")}`;
	}

	/** Values of a facet that still match something, plus the chosen ones so they can be unchosen. */
	function valuesOf(facet: FilterFacet): string[] {
		return [...new Set([...Object.keys(counts[facet]), ...(filters[facet] ?? [])])].sort(
			(a, b) => (counts[facet][b] ?? 0) - (counts[facet][a] ?? 0) || a.localeCompare(b)
		);
	}

	onMount(() => {
		const params = new URLSearchParams(location.search);
		picks = parsePicks(params.get("pick"), known);
		filters = parseFilters(params);
		query = params.get("q") ?? "";
		const g = params.get("group");
		if (g && groups.includes(g)) group = g;
		callback = safeCallback(params.get("cb"));
		const d = localStorage.getItem("ca-gallery-density");
		if (d === "compact" || d === "comfortable") density = d;
		// Thumbnails of the admin pages render signed in with the public demo account.
		ensureDemoSession();
		scheme = document.documentElement.classList.contains("dark") ? "dark" : "light";
		const hash = location.hash.match(/^#(\d{3,4}|page-[a-z0-9-]+)$/)?.[1];
		if (hash) document.getElementById(hash)?.scrollIntoView({ block: "center" });
	});

	function setDensity(v: "comfortable" | "compact") {
		density = v;
		localStorage.setItem("ca-gallery-density", v);
	}

	/** A facet value as a person reads it: `component/input` is "Input", `js-light` is "Js light". */
	function valueLabel(facet: FilterFacet, v: string): string {
		const tail = facet === "subtype" ? (v.split("/").pop() ?? v) : v;
		return groupLabel(tail);
	}
	/** A group id as a person reads it: `docs-kit` is "Docs kit". */
	function groupLabel(g: string): string {
		const w = g.replace(/-/g, " ");
		return w.charAt(0).toUpperCase() + w.slice(1);
	}
	const densityItems = [
		{ value: "comfortable" as const, icon: LayoutGrid, "aria-label": "Large cards" },
		{ value: "compact" as const, icon: Rows3, "aria-label": "Small cards" },
	];
</script>

{#snippet facetList()}
	<div class="gx-facets">
		{#each LIST_FACETS as facet (facet)}
			{@const values = valuesOf(facet)}
			{#if values.length}
				{@const all = expanded[facet] || values.length <= SHORT + 2}
				<section class="gx-facet" aria-labelledby="gx-facet-{facet}">
					<h3 class="gx-facet__title" id="gx-facet-{facet}">{FACET_TITLES[facet]}</h3>
					<ul class="gx-facet__list" role="group" aria-label={FACET_TITLES[facet]}>
						{#each all ? values : values.slice(0, SHORT) as value (value)}
							<li class="gx-opt">
								<Checkbox
									label={valueLabel(facet, value)}
									checked={filters[facet]?.includes(value) ?? false}
									onchange={() => toggleValue(facet, value)}
								/>
								<span class="gx-opt__n" aria-hidden="true">{counts[facet][value] ?? 0}</span>
							</li>
						{/each}
					</ul>
					{#if values.length > SHORT + 2}
						<button
							type="button"
							class="gx-facet__more"
							aria-expanded={all}
							onclick={() => (expanded = { ...expanded, [facet]: !all })}
						>
							{all ? "Show fewer" : `Show all ${values.length}`}
						</button>
					{/if}
				</section>
			{/if}
		{/each}
	</div>
{/snippet}

<div class="gx" data-density={density}>
	<header class="gx__head">
		<h1 class="gx__h1">Gallery</h1>
		<p class="gx__lead">
			{elements.length - pageCount} demos and {pageCount} full pages, every one live. Tick what you like, copy the list, and
			your agent calls <code>get_demo</code> for each number.
		</p>
		{@render intro?.()}
	</header>

	<div class="gx__bar">
		<div class="gx__search">
			<SearchField label="Search the gallery" bind:value={query} debounce={120} onsearch={syncUrl} count={visible.length} />
		</div>
		<Button variant="outlined" class="gx__filters-btn" onclick={() => (sheetOpen = true)}>
			{#snippet leading()}<SlidersHorizontal size={16} aria-hidden="true" />{/snippet}
			Filters{#if activeCount}<span class="gx__badge">{activeCount}</span>{/if}
		</Button>
		<SegmentedControl size="sm" aria-label="Card size" items={densityItems} value={density} onchange={setDensity} />
	</div>

	<ScrollRow label="Groups" size="sm" class="gx__groups">
		<Chip size="sm" label={`All ${matching.length}`} selected={group === "all"} onclick={() => pickGroup("all")} />
		{#each groups as g (g)}
			{@const n = groupCounts.get(g) ?? 0}
			{#if n || group === g}
				<Chip size="sm" label={`${groupLabel(g)} ${n}`} selected={group === g} onclick={() => pickGroup(g)} />
			{/if}
		{/each}
	</ScrollRow>

	<div class="gx__body">
		<aside class="gx__side" aria-label="Filters">
			<div class="gx__side-head">
				<span class="gx__side-title">Filters</span>
				{#if anything}<button type="button" class="gx__clear" onclick={clearAll}>Clear all</button>{/if}
			</div>
			{@render facetList()}
		</aside>

		<section class="gx__main" aria-label="Results">
			<div class="gx__status">
				<p class="gx__count"><strong>{visible.length}</strong> of {elements.length}</p>
				{#each FILTER_FACETS as facet (facet)}
					{#each filters[facet] ?? [] as value (value)}
						<Chip size="sm" deletable label={`${FACET_TITLES[facet]}: ${valueLabel(facet, value)}`} ondelete={() => toggleValue(facet, value)} />
					{/each}
				{/each}
				{#if words.length}
					<Chip size="sm" deletable label={`“${query.trim()}”`} ondelete={() => { query = ""; syncUrl(); }} />
				{/if}
			</div>

			{#if visible.length}
				<ul class="gx__grid">
					{#each visible as e (e.id)}
						<li class="gx-cell">
							<article class="gx-card" id={e.id} class:gx-card--picked={picked.has(e.id)}>
								<div class="gx-card__stage" class:gx-card__stage--page={e.kind === "page"}>
									{#if e.kind === "page" && e.route}
										<PageThumb route={e.route} title={e.title} {scheme} />
									{:else if e.path}
										<div class="gx-card__live"><GalleryPreview path={e.path} title={e.title} /></div>
									{/if}
									<!-- The stretched link: the whole stage opens the viewer; one real link per card for the keyboard. -->
									<a class="gx-card__open" href={viewerHref(e.id)} aria-label={`Open ${e.title}`}>
										<span class="gx-card__open-label" aria-hidden="true">Open <ArrowUpRight size={14} /></span>
									</a>
									<span class="gx-card__pick">
										<Checkbox
											hideLabel
											label={`Pick ${e.kind === "page" ? e.title : `#${e.id}`}`}
											checked={picked.has(e.id)}
											onchange={(on) => toggle(e.id, on)}
										/>
									</span>
								</div>
								<div class="gx-card__meta">
									<span class="gx-card__num">{e.kind === "page" ? "page" : `#${e.id}`}</span>
									<h2 class="gx-card__title">{e.title}</h2>
									{#if e.beta}<span class="gx-card__beta">beta</span>{/if}
									<a class="gx-card__group" href={e.docs}>{e.kind === "page" ? e.page : groupLabel(e.group)}</a>
								</div>
								<p class="gx-card__summary">{e.summary}</p>
							</article>
						</li>
					{/each}
				</ul>
			{:else}
				<div class="gx__empty">
					<p class="gx__empty-title">Nothing matches.</p>
					<p>Try fewer filters, or another word.</p>
					<Button variant="outlined" onclick={clearAll}>
						{#snippet leading()}<X size={16} aria-hidden="true" />{/snippet}
						Clear all
					</Button>
				</div>
			{/if}
		</section>
	</div>

	<Sheet bind:open={sheetOpen} title="Filters">
		{@render facetList()}
		{#snippet footer()}
			<div class="gx__sheet-foot">
				{#if anything}<Button variant="ghost" onclick={clearAll}>Clear all</Button>{/if}
				<Button onclick={() => (sheetOpen = false)}>Show {visible.length}</Button>
			</div>
		{/snippet}
	</Sheet>

	<StickyActions show={picks.length > 0} align="end">
		<span class="gx__picks"><strong>{picks.length}</strong> picked</span>
		<Button variant="ghost" onclick={clearPicks}>Clear</Button>
		<span data-testid="gallery-picks" data-value={text}>
			<CopyButton value={text} label="Copy picks" variant="outlined" toast="Picks copied" />
		</span>
		{#if callback}
			<Button onclick={sendToAi}>Send to AI</Button>
		{/if}
	</StickyActions>
</div>

<style>
	.gx {
		--gx-cell: 22rem;
		--gx-stage-h: 17rem;
		--gx-side: 15rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-4);
		min-width: 0;
	}
	.gx[data-density="compact"] {
		--gx-cell: 17rem;
		--gx-stage-h: 13rem;
	}
	.gx__head {
		display: grid;
		gap: var(--ca-space-2);
	}
	.gx__head > :global(:not(nav)) { max-width: 52rem; }
	.gx__head > :global(nav) { margin-block-start: var(--ca-space-3); }
	.gx__h1 {
		margin: 0;
		font-size: var(--ca-font-size-h1);
		line-height: var(--ca-line-height-tight);
		text-wrap: balance;
	}
	.gx__lead {
		margin: 0;
		color: var(--ca-text-secondary);
		text-wrap: pretty;
	}
	.gx__lead code {
		font-family: var(--ca-font-mono);
		font-size: 0.92em;
		color: var(--ca-text-primary);
	}

	/* One bar: search grows, the rest keeps its size. Sticks under the site header while the grid scrolls. */
	.gx__bar {
		position: sticky;
		inset-block-start: var(--ca-docs-header-h, var(--ca-space-12));
		z-index: var(--ca-z-sticky);
		display: flex;
		align-items: center;
		gap: var(--ca-space-2);
		padding-block: var(--ca-space-2);
		background: var(--ca-surface-base);
	}
	.gx__search {
		position: relative;
		flex: 1;
		min-width: 0;
	}
	/* A phone has one column either way. */
	@media (max-width: 599.98px) {
		.gx__bar > :global(.ca-seg) {
			display: none;
		}
	}
	.gx__badge {
		display: inline-grid;
		place-items: center;
		min-inline-size: var(--ca-space-5);
		margin-inline-start: var(--ca-space-1-5);
		padding-inline: var(--ca-space-1);
		border-radius: var(--ca-radius-pill);
		background: var(--ca-brand-fill);
		color: var(--ca-brand-contrast);
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
	}

	.gx__body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-6);
		min-width: 0;
	}
	.gx__side {
		display: none;
	}
	@media (min-width: 1200px) {
		.gx__body {
			grid-template-columns: var(--gx-side) minmax(0, 1fr);
		}
		.gx__side {
			position: sticky;
			inset-block-start: calc(var(--ca-docs-header-h, var(--ca-space-12)) + var(--ca-space-16));
			align-self: start;
			display: grid;
			gap: var(--ca-space-3);
			max-block-size: calc(var(--ca-vh) - var(--ca-docs-header-h, var(--ca-space-12)) - var(--ca-space-20));
			overflow-y: auto;
			overscroll-behavior: contain;
			padding-inline-end: var(--ca-space-2);
			mask-image: linear-gradient(to bottom, currentColor calc(100% - var(--ca-space-6)), transparent);
		}
		:global(.gx__filters-btn) {
			display: none;
		}
	}
	.gx__side-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.gx__side-title {
		font-weight: var(--ca-font-weight-semibold);
	}
	.gx__clear,
	.gx-facet__more {
		padding: 0;
		border: 0;
		background: none;
		color: var(--ca-brand-text);
		font: inherit;
		font-size: var(--ca-font-size-body2);
		text-decoration: underline;
		text-decoration-color: transparent;
		text-underline-offset: var(--ca-space-1);
	}
	.gx__clear:hover,
	.gx-facet__more:hover {
		text-decoration-color: currentColor;
	}
	.gx-facets {
		display: grid;
		gap: var(--ca-space-5);
		padding-block-end: var(--ca-space-6);
	}
	.gx-facet {
		display: grid;
		gap: var(--ca-space-1);
	}
	.gx-facet__title {
		margin: 0;
		font-family: var(--ca-font-sans);
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
		letter-spacing: var(--ca-overline-tracking);
		text-transform: uppercase;
		color: var(--ca-text-hint);
	}
	.gx-facet__list {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.gx-opt {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-2);
		min-width: 0;
	}
	.gx-opt__n {
		flex: none;
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
		color: var(--ca-text-hint);
	}
	.gx-facet__more {
		justify-self: start;
		min-block-size: var(--ca-space-8);
	}

	.gx__status {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ca-space-2);
		min-block-size: var(--ca-space-8);
		margin-block-end: var(--ca-space-3);
	}
	.gx__count {
		margin: 0 var(--ca-space-2) 0 0;
		font-size: var(--ca-font-size-body2);
		font-variant-numeric: tabular-nums;
		color: var(--ca-text-secondary);
	}
	.gx__count strong {
		color: var(--ca-text-primary);
	}

	.gx__grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--gx-cell)), 1fr));
		gap: var(--ca-space-6) var(--ca-space-5);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.gx-cell {
		display: grid;
		min-width: 0;
	}
	.gx-card {
		display: grid;
		grid-template-rows: auto auto 1fr;
		gap: var(--ca-space-2);
		min-width: 0;
		scroll-margin-block: calc(var(--ca-space-16) * 2);
	}
	/* The stage is the card: a sunken plate the demo sits on, framed by one hairline. */
	.gx-card__stage {
		position: relative;
		height: var(--gx-stage-h);
		contain: layout paint;
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-sunken, var(--ca-surface-raised));
		box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-outline-subtle);
		overflow: hidden;
		transition:
			box-shadow var(--ca-paint-fast) var(--ca-ease-standard),
			translate var(--ca-duration-fast) var(--ca-ease-standard);
	}
	.gx-card__live {
		display: grid;
		place-items: center;
		height: 100%;
		padding: var(--ca-space-5);
		box-sizing: border-box;
	}
	.gx-card:hover .gx-card__stage,
	.gx-card:focus-within .gx-card__stage {
		box-shadow:
			inset 0 0 0 var(--ca-border-width) var(--ca-outline-strong),
			var(--ca-shadow-md);
		translate: 0 calc(var(--ca-border-width) * -2);
	}
	.gx-card--picked .gx-card__stage {
		box-shadow:
			inset 0 0 0 var(--ca-border-width-strong) var(--ca-brand-main),
			var(--ca-shadow-sm);
	}
	.gx-card__open {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: flex-end;
		justify-content: flex-end;
		padding: var(--ca-space-3);
		color: var(--ca-text-primary);
		text-decoration: none;
		border-radius: inherit;
		--ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
	}
	.gx-card__open-label {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-1);
		min-height: var(--ca-space-8);
		padding-inline: var(--ca-space-3);
		border-radius: var(--ca-radius-pill);
		background: var(--ca-surface-raised);
		box-shadow:
			inset 0 0 0 var(--ca-border-width) var(--ca-outline-default),
			var(--ca-shadow-sm);
		font-size: var(--ca-font-size-body2);
		font-weight: var(--ca-font-weight-medium);
		opacity: 0;
		translate: 0 var(--ca-space-1);
		transition:
			opacity var(--ca-duration-fast) var(--ca-ease-standard),
			translate var(--ca-duration-fast) var(--ca-ease-standard);
	}
	.gx-card__pick {
		position: absolute;
		inset-block-start: var(--ca-space-2);
		inset-inline-start: var(--ca-space-2);
		display: grid;
		place-items: center;
		padding: var(--ca-space-1);
		border-radius: var(--ca-radius-md);
		background: var(--ca-surface-raised);
		box-shadow: var(--ca-shadow-sm);
		opacity: 0;
		transition: opacity var(--ca-duration-fast) var(--ca-ease-standard);
	}
	.gx-card:hover .gx-card__open-label,
	.gx-card__open:focus-visible .gx-card__open-label {
		opacity: 1;
		translate: 0;
	}
	.gx-card:hover .gx-card__pick,
	.gx-card__pick:focus-within,
	.gx-card--picked .gx-card__pick {
		opacity: 1;
	}
	/* Touch has no hover: both controls are always there. */
	@media (hover: none) {
		.gx-card__open-label,
		.gx-card__pick {
			opacity: 1;
			translate: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gx-card__stage,
		.gx-card__open-label {
			transition: none;
			translate: none;
		}
		.gx-card:hover .gx-card__stage {
			translate: none;
		}
	}
	.gx-card__meta {
		display: flex;
		align-items: baseline;
		gap: var(--ca-space-2);
		min-width: 0;
	}
	.gx-card__num {
		flex: none;
		font-family: var(--ca-font-mono);
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
		color: var(--ca-text-hint);
	}
	.gx-card__title {
		flex: 0 1 auto;
		min-width: 0;
		margin: 0;
		overflow: hidden;
		font-size: var(--ca-font-size-body1);
		font-weight: var(--ca-font-weight-semibold);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.gx-card__beta {
		flex: none;
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-semantic-warning-text, var(--ca-text-secondary));
	}
	.gx-card__group {
		flex: none;
		margin-inline-start: auto;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
		text-decoration: none;
	}
	.gx-card__group:hover {
		color: var(--ca-brand-text);
		text-decoration: underline;
	}
	.gx-card__summary {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		margin: 0;
		overflow: hidden;
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.gx[data-density="compact"] .gx-card__summary {
		display: none;
	}

	.gx__empty {
		display: grid;
		justify-items: start;
		gap: var(--ca-space-2);
		padding-block: var(--ca-space-12);
		color: var(--ca-text-secondary);
	}
	.gx__empty p {
		margin: 0;
	}
	.gx__empty-title {
		font-size: var(--ca-font-size-h4);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-primary);
	}
	.gx__sheet-foot {
		display: flex;
		justify-content: flex-end;
		gap: var(--ca-space-2);
	}
	.gx__picks {
		margin-inline-end: auto;
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.gx__picks strong {
		color: var(--ca-text-primary);
		font-variant-numeric: tabular-nums;
	}
</style>
