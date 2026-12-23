<script lang="ts">
	import { announce, Button, Chip, CopyButton, ScrollRow, SearchField, SegmentedControl, Sheet, StickyActions } from "@codeatlasdev/ui";
	import { LayoutGrid, Rows3, SlidersHorizontal, X } from "@lucide/svelte";
	import { onMount, untrack } from "svelte";
	import { FILTER_FACETS, type FilterFacet, parseFilters, writeFilters } from "../../../../packages/ui/scripts/index-search";
	import { AUTO } from "~/lib/gallery-card";
	import { GalleryState, type GalleryStart } from "./gallery-state.svelte";
	import GalleryCard from "./GalleryCard.svelte";
	import GalleryFilters from "./GalleryFilters.svelte";
	import { FACET_TITLES, groupLabel, valueLabel } from "./labels";
	import { copyText, parsePicks, safeCallback } from "./picks";

	let { groups, start }: { groups: string[]; start: GalleryStart } = $props();
	const g = new GalleryState(untrack(() => start));

	let query = $state("");
	let sheetOpen = $state(false);
	let density = $state<"comfortable" | "compact">("comfortable");
	let picks = $state<string[]>([]);
	let callback = $state<string | null>(null);
	let end = $state<HTMLElement>();

	const filters = $derived(g.ask.filters);
	const activeCount = $derived(FILTER_FACETS.reduce((n, f) => n + (filters[f]?.length ?? 0), 0));
	const words = $derived(g.ask.query.trim());
	const anything = $derived(activeCount > 0 || !!words || g.ask.group !== "all");
	const sorted = $derived([...picks].sort());
	const text = $derived(
		copyText(sorted.flatMap((id) => { const c = g.card(id); return c ? [{ id, title: c.title }] : []; }))
	);

	function toggle(id: string, on: boolean) {
		picks = on ? [...picks.filter((p) => p !== id), id] : picks.filter((p) => p !== id);
		announce(`${picks.length} picked`);
		syncUrl();
	}

	/** Words, facets, group and picks live in the URL, so every view is a shareable link. */
	function syncUrl() {
		const url = new URL(location.href);
		const set = (key: string, value: string) => (value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
		writeFilters(url.searchParams, filters);
		set("q", words);
		set("group", g.ask.group === "all" ? "" : g.ask.group);
		set("pick", sorted.join(","));
		history.replaceState(history.state, "", url);
	}
	function search(next: Partial<typeof g.ask>) {
		g.search(next);
		syncUrl();
	}
	function toggleValue(facet: FilterFacet, value: string) {
		const has = filters[facet] ?? [];
		search({ filters: { ...filters, [facet]: has.includes(value) ? has.filter((v) => v !== value) : [...has, value] } });
	}
	function clearAll() {
		query = "";
		search({ query: "", filters: {}, group: "all" });
	}
	function sendToAi() {
		if (callback) location.href = `${callback}${callback.includes("?") ? "&" : "?"}ids=${sorted.join(",")}`;
	}
	function setDensity(v: "comfortable" | "compact") {
		density = v;
		localStorage.setItem("ca-gallery-density", v);
	}

	onMount(async () => {
		const params = new URLSearchParams(location.search);
		const d = localStorage.getItem("ca-gallery-density");
		if (d === "compact" || d === "comfortable") density = d;
		callback = safeCallback(params.get("cb"));
		query = params.get("q") ?? "";
		const group = params.get("group") ?? "";
		const asked = parseFilters(params);
		if (query || groups.includes(group) || Object.keys(asked).length)
			g.search({ query, filters: asked, group: groups.includes(group) ? group : "all" });
		const pick = params.get("pick");
		if (pick) {
			await g.load();
			picks = parsePicks(pick, { has: (id) => !!g.card(id) });
		}
		const hash = location.hash.match(/^#(\d{3,4}|page-[a-z0-9-]+)$/)?.[1];
		if (!hash) return;
		if (!document.getElementById(hash)) await g.reveal(hash);
		requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ block: "center" }));
	});

	// Scrolling brings the next cards up to `AUTO`; from there a button does, so the footer can be reached.
	const byItself = $derived(g.left > 0 && g.cards.length < AUTO && !g.failed);
	$effect(() => {
		if (!end || !byItself) return;
		void g.cards.length;
		const io = new IntersectionObserver(([e]) => e?.isIntersecting && g.more(), { rootMargin: "600px" });
		io.observe(end);
		return () => io.disconnect();
	});

	const densityItems = [
		{ value: "comfortable" as const, icon: LayoutGrid, "aria-label": "Large cards" },
		{ value: "compact" as const, icon: Rows3, "aria-label": "Small cards" },
	];
</script>

<div class="gx" data-density={density}>
	<header class="gx__head">
		<h1 class="gx__h1">Components</h1>
		<p class="gx__lead">
			{start.total - start.pages} demos and {start.pages} full pages. Open one to resize it and copy its code, or
			tick several and hand the list to your AI.
		</p>
	</header>

	<div class="gx__bar">
		<div class="gx__search">
			<SearchField label="Search the gallery" bind:value={query} debounce={120} onsearch={() => search({ query })} count={g.total} />
		</div>
		<Button variant="outlined" class="gx__filters-btn" onclick={() => (sheetOpen = true)}>
			{#snippet leading()}<SlidersHorizontal size={16} aria-hidden="true" />{/snippet}
			Filters{#if activeCount}<span class="gx__badge">{activeCount}</span>{/if}
		</Button>
		<SegmentedControl size="sm" aria-label="Card size" items={densityItems} value={density} onchange={setDensity} />
	</div>

	<ScrollRow label="Groups" size="sm" class="gx__groups">
		<Chip size="sm" label={`All ${g.matching}`} selected={g.ask.group === "all"} onclick={() => search({ group: "all" })} />
		{#each groups as id (id)}
			{@const n = g.groups[id] ?? 0}
			{#if n || g.ask.group === id}
				<Chip size="sm" label={`${groupLabel(id)} ${n}`} selected={g.ask.group === id} onclick={() => search({ group: id })} />
			{/if}
		{/each}
	</ScrollRow>

	<div class="gx__body">
		<aside class="gx__side" aria-label="Filters">
			<GalleryFilters {filters} counts={g.counts} ontoggle={toggleValue} onclear={clearAll} clearable={anything} />
		</aside>

		<section class="gx__main" aria-label="Results" aria-busy={g.waiting}>
			<div class="gx__status">
				<p class="gx__count"><strong>{g.total}</strong> of {start.total}</p>
				{#each FILTER_FACETS as facet (facet)}
					{#each filters[facet] ?? [] as value (value)}
						<Chip size="sm" deletable label={`${FACET_TITLES[facet]}: ${valueLabel(facet, value)}`} ondelete={() => toggleValue(facet, value)} />
					{/each}
				{/each}
				{#if words}
					<Chip size="sm" deletable label={`“${words}”`} ondelete={() => { query = ""; search({ query: "" }); }} />
				{/if}
			</div>

			{#if g.from}
				<div class="gx__more"><Button variant="outlined" onclick={g.earlier}>Show the {g.from} before</Button></div>
			{/if}
			{#if g.total}
				<ul class="gx__grid">
					{#each g.cards as card (card.id)}
						<GalleryCard {card} picked={picks.includes(card.id)} onpick={toggle} />
					{/each}
				</ul>
				<div class="gx__more" bind:this={end}>
					{#if g.failed}
						<p role="alert">The rest of the gallery did not load.</p>
						<Button variant="outlined" onclick={g.load}>Try again</Button>
					{:else if g.left > 0 && !byItself}
						<Button variant="outlined" onclick={g.more}>Show more, {g.left} left</Button>
					{/if}
				</div>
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
		<GalleryFilters {filters} counts={g.counts} ontoggle={toggleValue} />
		{#snippet footer()}
			<div class="gx__sheet-foot">
				{#if anything}<Button variant="ghost" onclick={clearAll}>Clear all</Button>{/if}
				<Button onclick={() => (sheetOpen = false)}>Show {g.total}</Button>
			</div>
		{/snippet}
	</Sheet>

	<StickyActions show={picks.length > 0} align="end">
		<span class="gx__picks"><strong>{picks.length}</strong> picked</span>
		<Button variant="ghost" onclick={() => { picks = []; syncUrl(); }}>Clear</Button>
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
	.gx__more {
		display: grid;
		justify-items: center;
		gap: var(--ca-space-3);
		padding-block: var(--ca-space-6);
	}
	.gx__more:empty {
		padding-block: 0;
	}
	.gx__more p {
		margin: 0;
		color: var(--ca-text-secondary);
	}
</style>
