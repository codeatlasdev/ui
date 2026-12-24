<script lang="ts">
	import { Button, reducedMotion, SegmentedControl, Select } from "@codeatlasdev/ui";
	import { RotateCcw } from "@lucide/svelte";
	import type { StageScheme } from "./stage-protocol";

	interface Props {
		scheme: StageScheme | undefined;
		preset: string;
		width: number | "fill";
		presets: { value: string; label: string }[];
		motion: boolean;
		onreplay: () => void;
	}
	let {
		scheme = $bindable(),
		preset = $bindable(),
		width = $bindable(),
		presets,
		motion,
		onreplay,
	}: Props = $props();

	const schemes = [
		{ value: "light", label: "Light" },
		{ value: "dark", label: "Dark" },
	];
	const widths = [
		{ value: "390", label: "Phone" },
		{ value: "768", label: "Tablet" },
		{ value: "fill", label: "Full" },
	];
</script>

<div class="iv-opts">
	<SegmentedControl
		size="sm"
		aria-label="Light or dark"
		value={scheme ?? ""}
		items={schemes}
		onchange={(v) => (scheme = v as StageScheme)}
	/>
	<div class="iv-opts__theme">
		<Select
			size="sm"
			aria-label="Color theme"
			value={preset}
			options={[{ value: "", label: "Theme: default" }, ...presets]}
			onchange={(v) => (preset = v)}
		/>
	</div>
	<div class="iv-opts__width">
		<SegmentedControl
			size="sm"
			aria-label="Preview width"
			value={width === 1280 ? "fill" : String(width)}
			items={widths}
			onchange={(v) => (width = v === "fill" ? "fill" : Number(v))}
		/>
	</div>
	{#if motion}
		<Button size="sm" variant="ghost" onclick={onreplay}>
			{#snippet leading()}<RotateCcw size={16} aria-hidden="true" />{/snippet}
			Replay{reducedMotion.value ? " (motion reduced)" : ""}
		</Button>
	{/if}
</div>

<style>
	.iv-opts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-2);
	}
	.iv-opts__theme {
		--iv-opts-theme-w: 11rem;
		width: var(--iv-opts-theme-w);
	}
	/* A width to choose exists only where the window has room to spare around it. */
	.iv-opts__width {
		display: none;
	}
	@media (min-width: 900px) {
		.iv-opts {
			justify-content: flex-end;
		}
		.iv-opts__width {
			display: block;
			margin-inline-end: auto;
			order: -1;
		}
	}
</style>
