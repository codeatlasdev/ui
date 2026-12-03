<script lang="ts">
	// The hero's product surface, made only of real @codeatlasdev/ui components at their real size.
	// It starts as the page is (preset, surface style and scheme inherited from <html>), so the first
	// screen is one look; the dock below restyles this island only, through the same attributes an app
	// uses (data-preset, data-style, data-theme-scope). Nothing moves on its own: the chart draws in once
	// (skipped under reduced motion) and "Ship it" runs a release when someone presses it.
	import {
		Button,
		Chip,
		Card,
		KpiCard,
		SegmentedControl,
		StatusChip,
		SwatchGroup,
		Switch,
		Toaster,
		colorScheme,
		toast,
		type BuiltinPresetId,
		type SurfaceStyle,
	} from "@codeatlasdev/ui";
	import { Activity, Boxes, Gauge, Layers, Rocket, Users } from "@lucide/svelte";
	import { onMount } from "svelte";

	// A curated order of six built-ins for the dock, not the full set: a rename of one fails the type check.
	const PRESETS = ["ocean", "violet", "emerald", "rose", "cyan", "amber"] as const satisfies readonly BuiltinPresetId[];
	const STYLES: SurfaceStyle[] = ["solid", "flat", "frosted", "glass"];

	// null = inherit the page. A pick scopes this island only; nothing is written back to the page.
	let preset = $state<string | null>(null);
	let style = $state<SurfaceStyle | null>(null);
	let dark = $state<boolean | null>(null);
	let live = $state(false);

	const scope = $derived(dark === null ? undefined : dark ? "dark" : "light");

	// ── Product state ────────────────────────────────────────────────────
	const revenue = 41.2;
	const teams = 1284;
	let autoDeploy = $state(true);
	let releasing = $state(false);
	let shipped = $state(false);
	let range = $state<"12w" | "4w">("12w");
	let drawn = $state(false);

	const series = [14, 18, 15, 22, 19, 27, 24, 31, 29, 36, 33, 41];
	const traffic = [9, 12, 8, 14, 11, 16, 13, 12, 18, 15, 20, 19];
	const shown = $derived(range === "12w" ? series : series.slice(-4));
	const shownTraffic = $derived(range === "12w" ? traffic : traffic.slice(-4));

	const status = $derived(
		releasing
			? { kind: "info" as const, label: "Releasing v2…" }
			: shipped
				? { kind: "success" as const, label: "v2 is live" }
				: autoDeploy
					? { kind: "success" as const, label: "All systems normal" }
					: { kind: "warning" as const, label: "Auto deploy paused" },
	);

	// Data graphic, drawn from the numbers. Paints on the server and without JS, and takes its
	// color from the active preset (currentColor), unlike a canvas chart that needs the client.
	function spark(data: number[], w: number, h: number) {
		const max = Math.max(...data);
		const min = Math.min(...data);
		const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 3 - ((v - min) / (max - min || 1)) * (h - 6)]);
		const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
		return { line, area: `${line} L${w} ${h} L0 ${h} Z` };
	}
	const line = $derived(spark(shown, 320, 64));
	const bars = $derived.by(() => {
		const slot = 320 / shownTraffic.length;
		const w = Math.min(16, slot * 0.6);
		return shownTraffic.map((v, i) => ({ x: i * slot + (slot - w) / 2, w, h: 4 + ((v - 8) / 12) * 32 }));
	});
	const summary = $derived(
		`Revenue rising from ${shown[0]} to ${shown[shown.length - 1]} over ${shown.length} weeks`,
	);

	const fmt = new Intl.NumberFormat("en-US");

	let releaseTimer: ReturnType<typeof setTimeout> | undefined;

	function ship() {
		if (releasing) return;
		releasing = true;
		shipped = false;
		const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
		const done = () => {
			releasing = false;
			shipped = true;
			toast.success("v2 is live for every Northwind team.");
		};
		// Reduced motion: no staged wait, the outcome is immediate.
		if (reduce) done();
		else releaseTimer = setTimeout(done, 1400);
	}

	onMount(() => {
		live = true;
		// The chart draws in once, only when motion is welcome; otherwise it is already complete.
		if (!matchMedia("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(() => (drawn = true));
		else drawn = true;
		return () => {
			if (releaseTimer) clearTimeout(releaseTimer);
		};
	});
</script>

<div class="stage" data-preset={preset ?? undefined} data-style={style ?? undefined} data-live={live ? "" : undefined} data-drawn={drawn ? "" : undefined}>
	<!-- Theme island: [data-preset] on the wrapper, [data-theme-scope] on the descendant that repaints. -->
	<div class="stage__surface" data-theme-scope={scope}>
		<header class="stage__bar">
			<div class="stage__brand">
				<Layers size={16} aria-hidden="true" />
				<strong>Northwind</strong>
			</div>
			<StatusChip status={status.kind} label={status.label} />
		</header>

		<div class="stage__grid">
			<KpiCard title="Revenue" value={revenue.toFixed(1)} unit="k" trend={12.4} icon={Gauge} />
			<KpiCard title="Active teams" value={fmt.format(teams)} trend={4.1} icon={Users} />

			<Card elevation={4} class="stage__chart">
				<div class="stage__chart-head">
					<p class="stage__chart-title">Weekly growth</p>
					<SegmentedControl
						size="sm"
						aria-label="Chart range"
						bind:value={range}
						items={[
							{ value: "12w", label: "12 weeks" },
							{ value: "4w", label: "4 weeks" },
						]}
					/>
				</div>
				<svg class="stage__spark" viewBox="0 0 320 64" preserveAspectRatio="none" role="img" aria-label={summary}>
					<path d={line.area} class="stage__area" />
					<path d={line.line} class="stage__line" pathLength="1" vector-effect="non-scaling-stroke" />
				</svg>
				<svg class="stage__spark stage__spark--bars" viewBox="0 0 320 40" preserveAspectRatio="none" role="img" aria-label={`Weekly traffic, ${bars.length} bars`}>
					{#each bars as b, i}
						<rect x={b.x} y={40 - b.h} width={b.w} height={b.h} rx="2" class="stage__bar-rect" style:--i={i} />
					{/each}
				</svg>
			</Card>

			<Card class="stage__controls" title="Release">
				<div class="stage__row">
					<Chip label="v2 rollout" icon={Rocket} variant="brand" size="sm" />
					<Chip label="Beta" icon={Boxes} size="sm" />
					<Chip label={shipped ? "Live" : "Staging"} icon={Activity} variant={shipped ? "success" : "default"} size="sm" />
				</div>
				<div class="stage__row stage__row--between">
					<Switch bind:checked={autoDeploy} label="Auto deploy" />
				</div>
				<div class="stage__row">
					<Button size="sm" variant="outlined" disabled={releasing} onclick={ship}>{releasing ? "Shipping…" : shipped ? "Ship again" : "Ship it"}</Button>
					<Button size="sm" variant="ghost" onclick={() => (range = range === "12w" ? "4w" : "12w")}>Preview</Button>
				</div>
			</Card>
		</div>
	</div>

	<div class="stage__dock" role="group" aria-label="Restyle this panel">
		<SwatchGroup aria-label="Color" size="sm" value={preset ?? ""} items={PRESETS.map((p) => ({ value: p }))} onchange={(v) => (preset = v)} />
		<SegmentedControl
			size="sm"
			aria-label="Surface style"
			value={style ?? colorScheme.style}
			items={STYLES.map((s) => ({ value: s, label: s }))}
			onchange={(v) => (style = v as SurfaceStyle)}
		/>
		<Switch label="Dark" checked={dark ?? colorScheme.isDark} onchange={(v) => (dark = v)} />
	</div>
</div>

<Toaster />

<style>
	.stage {
		display: grid;
		gap: var(--ca-space-4);
		min-width: 0;
	}
	/* The island repaints its own ground: surface tokens re-resolve through data-theme-scope. It is a
	   container, so its grid follows its own width, not the viewport's. */
	.stage__surface {
		position: relative;
		container-type: inline-size;
		padding: var(--ca-space-5);
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-base);
		color: var(--ca-text-primary);
		box-shadow: 0 0 0 1px var(--ca-outline-subtle);
		transition:
			background var(--ca-duration-slow) var(--ca-ease-standard),
			color var(--ca-duration-slow) var(--ca-ease-standard);
	}
	.stage__bar {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-3);
		margin-bottom: var(--ca-space-4);
	}
	.stage__brand {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-2);
		color: var(--ca-brand-text);
		font-size: var(--ca-font-size-body2);
	}
	.stage__brand strong {
		color: var(--ca-text-primary);
		font-weight: 650;
	}
	.stage__grid {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--ca-space-3);
	}
	.stage__grid > :global(.stage__chart),
	.stage__grid > :global(.stage__controls) {
		grid-column: 1 / -1;
	}
	@container (min-width: 600px) {
		.stage__grid {
			grid-template-columns: 1fr 1fr 1.2fr;
		}
		.stage__grid > :global(.stage__chart) {
			grid-column: 1 / 3;
		}
		.stage__grid > :global(.stage__controls) {
			grid-column: 3;
			grid-row: 1 / 3;
		}
	}
	.stage__chart-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-2);
		margin: 0 0 var(--ca-space-3);
	}
	.stage__chart-title {
		margin: 0;
		font-size: var(--ca-font-size-body2);
		font-weight: var(--ca-font-weight-semibold);
	}
	.stage__spark {
		--stage-spark-block-size: 64px;
		display: block;
		inline-size: 100%;
		block-size: var(--stage-spark-block-size);
		color: var(--ca-brand-main);
		overflow: visible;
	}
	.stage__spark--bars {
		--stage-spark-bars-block-size: 40px;
		block-size: var(--stage-spark-bars-block-size);
		margin-top: var(--ca-space-3);
		color: var(--ca-brand-light);
	}
	.stage__area {
		fill: currentColor;
		opacity: 0.14;
	}
	.stage__line {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.stage__bar-rect {
		fill: currentColor;
		opacity: 0.8;
	}
	/* Draw-in: the line is traced and the bars rise once the island is live. The static markup is the
	   final state, so nothing here is needed to read the chart (no JS, reduced motion, screenshots). */
	@media (prefers-reduced-motion: no-preference) {
		.stage:not([data-drawn]) .stage__line {
			stroke-dasharray: 1;
			stroke-dashoffset: 1;
		}
		.stage:not([data-drawn]) .stage__area {
			opacity: 0;
		}
		.stage:not([data-drawn]) .stage__bar-rect {
			transform: scaleY(0);
		}
		.stage__line {
			stroke-dasharray: 1;
			stroke-dashoffset: 0;
			transition: stroke-dashoffset 1.1s var(--ca-ease-decelerate);
		}
		.stage__area {
			transition: opacity 0.9s var(--ca-ease-standard) 0.5s;
		}
		.stage__bar-rect {
			transform-box: fill-box;
			transform-origin: bottom;
			transition: transform 0.6s var(--ca-ease-decelerate) calc(var(--i, 0) * 45ms);
		}
	}
	.stage__row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-2);
		align-items: center;
		margin-bottom: var(--ca-space-3);
	}
	.stage__row:last-child {
		margin-bottom: 0;
	}
	.stage__row--between {
		justify-content: space-between;
	}
	.stage__dock {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ca-space-3) var(--ca-space-5);
	}
</style>
