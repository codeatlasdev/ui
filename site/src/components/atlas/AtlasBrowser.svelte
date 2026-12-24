<script lang="ts">
	import { announce, Button, EmptyState, Sheet, TextField } from "@codeatlasdev/ui";
	import { SlidersHorizontal } from "@lucide/svelte";
	import { onMount } from "svelte";
	import AtlasFilters, { type Band, BANDS } from "./AtlasFilters.svelte";
	import {
		CATEGORIES,
		type Category,
			filterTerms,
		type Filters,
			SCORE_NAMES,
		type ScoreName,
			STANDARDIZATIONS,
		type Standardization,
		type Status,
		STATUS_LABEL,
		STATUSES,
		termHref,
		TERMS,
		type Trend,
		TREND_LABEL,
		TRENDS,
	} from "~/data/atlas/atlas";

	let query = $state("");
	// A phone has the choices in a sheet, so the results start on the first screen.
	let open = $state(false);
	let category = $state("all");
	let status = $state("all");
	let trend = $state("all");
	let standardization = $state("all");
	let bands = $state<Record<ScoreName, Band>>({ complexity: "any", expressiveness: "any", density: "any" });

	const pick = <T extends string>(v: string, list: readonly T[]) => (list.includes(v as T) ? (v as T) : undefined);

	const filters = $derived<Filters>({
		query,
		category: pick<Category>(category, CATEGORIES),
		status: pick<Status>(status, STATUSES),
		trend: pick<Trend>(trend, TRENDS),
		standardization: pick<Standardization>(standardization, STANDARDIZATIONS),
		complexity: BANDS[bands.complexity] as [number, number] | undefined,
		expressiveness: BANDS[bands.expressiveness] as [number, number] | undefined,
		density: BANDS[bands.density] as [number, number] | undefined,
	});
	const visible = $derived(filterTerms(TERMS, filters));
	const active = $derived(
		[query.trim(), category, status, trend, standardization, ...Object.values(bands)].filter(
			(v) => v && v !== "all" && v !== "any"
		).length
	);

	/** The choices alone: the search box stays in sight and has its own clear. */
	const chosen = $derived(active - (query.trim() ? 1 : 0));

	function reset() {
		query = "";
		category = status = trend = standardization = "all";
		bands = { complexity: "any", expressiveness: "any", density: "any" };
	}

	// Filters live in the URL so a filtered view can be shared or reopened.
	const KEYS = ["q", "category", "status", "trend", "standardization", ...SCORE_NAMES] as const;
	onMount(() => {
		const p = new URLSearchParams(location.search);
		query = p.get("q") ?? "";
		category = p.get("category") ?? "all";
		status = p.get("status") ?? "all";
		trend = p.get("trend") ?? "all";
		standardization = p.get("standardization") ?? "all";
		for (const n of SCORE_NAMES) {
			const v = p.get(n);
			if (v && v in BANDS) bands[n] = v as Band;
		}
	});
	$effect(() => {
		const state: Record<string, string> = {
			q: query.trim(),
			category,
			status,
			trend,
			standardization,
			...bands,
		};
		const url = new URL(location.href);
		for (const k of KEYS) {
			const v = state[k];
			if (v && v !== "all" && v !== "any") url.searchParams.set(k, v);
			else url.searchParams.delete(k);
		}
		history.replaceState(history.state, "", url);
	});
	let announced = $state(false);
	$effect(() => {
		const n = visible.length;
		if (!announced) {
			announced = true;
			return;
		}
		announce(`${n} of ${TERMS.length} terms shown`);
	});
</script>

{#snippet choices()}
	<AtlasFilters bind:category bind:status bind:trend bind:standardization bind:bands />
{/snippet}

<section class="atlas-browser" aria-label="Browse the atlas">
	<form class="atlas-browser__filters" role="search" onsubmit={(e) => e.preventDefault()}>
		<TextField
			label="Search the atlas"
			placeholder="Term, trait, sector or definition"
			type="search"
			bind:value={query}
		/>
		<div class="atlas-browser__wide">{@render choices()}</div>
		<p class="atlas-browser__bar">
			<Button variant="outlined" size="sm" type="button" class="atlas-browser__open" onclick={() => (open = true)}>
				{#snippet leading()}<SlidersHorizontal size={16} aria-hidden="true" />{/snippet}
				{chosen ? `Filters (${chosen})` : "Filters"}
			</Button>
			<span class="atlas-browser__count" data-testid="atlas-count">{visible.length} of {TERMS.length} terms</span>
			{#if active}<Button variant="ghost" size="sm" type="button" onclick={reset}>Clear {active} filter{active === 1 ? "" : "s"}</Button>{/if}
		</p>
	</form>

	{#if visible.length === 0}
		<EmptyState title="No term matches" description="Clear a filter or search for a shorter word." />
	{:else}
		<ul class="atlas-browser__list">
			{#each visible as t (t.id)}
				<li class="atlas-card">
					<p class="atlas-card__meta">
						<span class="atlas-card__id">{t.id}</span>
						{t.category}: {t.subcategory}
					</p>
					<h2 class="atlas-card__title"><a href={termHref(t)}>{t.term}</a></h2>
					<p class="atlas-card__def">{t.definition}</p>
					<p class="atlas-card__foot">
						<span>{STATUS_LABEL[t.status]}</span>
						<span>Trend: {TREND_LABEL[t.trend]}</span>
					</p>
				</li>
			{/each}
		</ul>
	{/if}

	<Sheet bind:open title="Filters">
		{@render choices()}
		{#snippet footer()}
			<Button fullWidth onclick={() => (open = false)}>Show {visible.length} {visible.length === 1 ? "term" : "terms"}</Button>
		{/snippet}
	</Sheet>
</section>

<style>
	.atlas-browser,
	.atlas-browser__filters {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ca-space-4);
	}
	.atlas-browser { gap: var(--ca-space-5); }
	.atlas-browser__bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ca-space-3);
		margin: 0;
	}
	:global(.atlas-browser__open) {
		display: none;
	}
	@media (max-width: 599.98px) {
		.atlas-browser__wide {
			display: none;
		}
		:global(.atlas-browser__open) {
			display: inline-flex;
		}
	}
	.atlas-browser__count {
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-body2);
	}
	.atlas-browser__list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
		gap: var(--ca-space-4);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.atlas-card {
		position: relative;
		display: grid;
		align-content: start;
		gap: var(--ca-space-2);
		padding: var(--ca-space-4);
		border: var(--ca-border-width) solid var(--ca-outline-subtle);
		border-radius: var(--ca-radius-md);
		background: var(--ca-surface-raised);
	}
	.atlas-card:focus-within,
	.atlas-card:hover {
		border-color: var(--ca-outline-strong);
	}
	.atlas-card__meta {
		margin: 0;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.atlas-card__id {
		font-family: var(--ca-font-mono);
		margin-inline-end: var(--ca-space-1);
	}
	.atlas-card__title {
		margin: 0;
		font-size: var(--ca-font-size-h5);
	}
	/* The title link covers the card: one real link per card for keyboard and screen readers. */
	.atlas-card__title a::after {
		content: "";
		position: absolute;
		inset: 0;
	}
	.atlas-card__def {
		margin: 0;
		color: var(--ca-text-body);
		font-size: var(--ca-font-size-body2);
	}
	.atlas-card__foot {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-3);
		margin: 0;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
</style>
