<!-- A drawn map: park, river and the 8 km loop, solid orange where the pace is tempo. -->
<script lang="ts">
	let { done, live }: { done: number; live: boolean } = $props();
	const ROUTE =
		"M70 190 C60 130 92 92 140 98 C188 104 196 58 250 48 C304 38 352 62 344 108 C336 150 286 138 262 172 C236 210 190 222 144 206 C112 196 76 218 70 190 Z";
	let path = $state<SVGPathElement>();
	const runner = $derived(path?.getPointAtLength(path.getTotalLength() * done));
</script>

<svg viewBox="0 0 400 250" role="img" aria-label="Route: an 8 km loop from Mill Bridge through Alder Park and back">
	<rect class="land" width="400" height="250" />
	<path class="park" d="M180 90 C220 62 300 70 318 104 C334 140 270 138 240 170 C212 198 160 186 150 156 C142 128 154 108 180 90 Z" />
	<path class="water" d="M-10 232 C60 238 100 250 170 232 C260 208 290 214 330 172 C362 138 372 90 410 74" />
	<path class="street" d="M0 62 L120 70 L150 0 M20 250 L44 120 L0 104 M300 250 L322 196 L400 190" />
	<path bind:this={path} class="route easy" d={ROUTE} />
	<path class="route tempo" d={ROUTE} pathLength="100" />
	<g class="start" transform="translate(70 190)">
		<circle r="9" />
		<path d="M-3 4 V-5 L5 -2 L-3 1" />
	</g>
	{#if live && runner}
		<circle class="runner" cx={runner.x} cy={runner.y} r="10" />
	{/if}
	<text x="86" y="182">Mill Bridge</text>
	<text x="196" y="132">Alder Park</text>
</svg>

<style>
	svg {
		--stride-route: 7;
		width: 100%;
		height: auto;
		border-radius: var(--ca-radius-xl);
	}
	.land {
		fill: var(--ca-surface-sunken);
	}
	.park {
		fill: color-mix(in oklab, var(--ca-semantic-success) 22%, var(--ca-surface-sunken));
	}
	.water,
	.street,
	.route {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.water {
		stroke: color-mix(in oklab, var(--ca-semantic-info) 35%, var(--ca-surface-sunken));
		stroke-width: 26;
	}
	.street {
		stroke: var(--ca-outline-default);
		stroke-width: 3;
	}
	.route {
		stroke-width: var(--stride-route);
	}
	.easy {
		stroke: var(--ca-semantic-info);
	}
	.tempo {
		stroke: var(--ca-brand-main);
		stroke-dasharray: 0 25 50 25;
		stroke-linecap: butt;
	}
	.start circle {
		fill: var(--ca-text-primary);
	}
	.start path {
		fill: var(--ca-surface-base);
		stroke: var(--ca-surface-base);
	}
	.runner {
		fill: var(--ca-surface-base);
		stroke: var(--ca-text-primary);
		stroke-width: 5;
	}
	text {
		fill: var(--ca-text-secondary);
		font-size: calc(var(--ca-font-size-caption) * 1.15);
		font-weight: var(--ca-font-weight-semibold);
	}
</style>
