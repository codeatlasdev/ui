<script lang="ts" module>
	// The three scales are relative editorial judgements, so the filter is a coarse band, not a number.
	export const BANDS = {
		any: undefined,
		low: [1, 2],
		mid: [3, 3],
		high: [4, 5],
	} as const;
	export type Band = keyof typeof BANDS;
</script>

<script lang="ts">
	import { Select } from "@codeatlasdev/ui";
	import {
		CATEGORIES,
		facetCounts,
		SCORE_LABEL,
		SCORE_NAMES,
		type ScoreName,
		STANDARDIZATION_LABEL,
		STATUS_LABEL,
		TERMS,
		TREND_LABEL,
	} from "~/data/atlas/atlas";

	// The choices of the atlas: beside the results on a wide screen, in a sheet on a phone.
	let {
		category = $bindable(),
		status = $bindable(),
		trend = $bindable(),
		standardization = $bindable(),
		bands = $bindable(),
	}: {
		category: string;
		status: string;
		trend: string;
		standardization: string;
		bands: Record<ScoreName, Band>;
	} = $props();

	const bandOptions = [
		{ value: "any", label: "Any" },
		{ value: "low", label: "Low (1 to 2)" },
		{ value: "mid", label: "Medium (3)" },
		{ value: "high", label: "High (4 to 5)" },
	];
	const options = (labels: Record<string, string> | readonly string[], counts: Map<string, number>) => [
		{ value: "all", label: "All" },
		...(Array.isArray(labels) ? labels.map((l) => [l, l] as const) : Object.entries(labels)).map(
			([value, label]) => ({ value, label: `${label} (${counts.get(value) ?? 0})` })
		),
	];
	const categoryOptions = options(CATEGORIES, facetCounts(TERMS, "category"));
	const statusOptions = options(STATUS_LABEL, facetCounts(TERMS, "status"));
	const trendOptions = options(TREND_LABEL, facetCounts(TERMS, "trend"));
	const standardizationOptions = options(STANDARDIZATION_LABEL, facetCounts(TERMS, "standardization"));
</script>

<div class="atlas-filters">
	<Select label="Category" options={categoryOptions} bind:value={category} />
	<Select label="Status in 2026" options={statusOptions} bind:value={status} />
	<Select label="Trend 2027 to 2030" options={trendOptions} bind:value={trend} />
	<Select label="How standard is the term" options={standardizationOptions} bind:value={standardization} />
	{#each SCORE_NAMES as name (name)}
		<Select
			label={`${SCORE_LABEL[name]} (heuristic)`}
			options={bandOptions}
			value={bands[name]}
			onchange={(v) => (bands[name] = v as Band)}
		/>
	{/each}
</div>

<style>
	.atlas-filters {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: var(--ca-space-3);
	}
</style>
