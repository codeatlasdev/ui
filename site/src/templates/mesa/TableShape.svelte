<!-- One table: a button sized and placed on the plan, its chairs drawn around it. -->
<script lang="ts">
	import { NOW, type Table } from "./data";
	import { stateLabel } from "./seating";

	interface Props {
		table: Table;
		selected: boolean;
		match: boolean;
		best: boolean;
		dim: boolean;
		onpress: () => void;
	}
	let { table: t, selected, match, best, dim, onpress }: Props = $props();
	const minutes = $derived(t.since === undefined ? null : NOW - t.since);
	const line = $derived(minutes !== null ? `${minutes}′` : (t.at ?? `${t.seats} seats`));
	const side = $derived(t.seats === 2 ? 1 : t.seats === 4 ? 2 : 3);
</script>

<button
	class={["table", t.state, `seats${t.seats}`, { selected, match, best, dim }]}
	style:left="{(t.x / 360) * 100}%"
	style:top="{(t.y / 470) * 100}%"
	aria-pressed={selected}
	onclick={onpress}
>
	<span class="chairs top" aria-hidden="true">{#each { length: side } as _, i (i)}<i></i>{/each}</span>
	<span class="ca-sr-only">Table {t.id}, {t.seats} seats, {stateLabel[t.state]}{t.party ? `, ${t.party}` : ''}{minutes !== null ? `, ${minutes} minutes` : t.at ? ` at ${t.at}` : ''}{best ? ', best fit' : ''}</span>
	<strong aria-hidden="true">{t.id}</strong>
	<span class="line" aria-hidden="true">{line}</span>
	<span class="chairs bottom" aria-hidden="true">{#each { length: t.seats - side } as _, i (i)}<i></i>{/each}</span>
</button>

<style>
	.table {
		--mesa-w: 15cqi;
		--mesa-h: 12.5cqi;
		--mesa-chair: 3.4cqi;
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: var(--mesa-w);
		height: var(--mesa-h);
		min-width: var(--ca-touch-target);
		min-height: var(--ca-touch-target);
		padding: 0;
		translate: -50% -50%;
		border: var(--ca-border-width-strong) solid transparent;
		border-radius: var(--ca-radius-md);
		background: light-dark(
			var(--ca-surface-raised),
			color-mix(in oklab, var(--ca-text-primary) 17%, var(--ca-surface-base))
		);
		box-shadow: var(--ca-shadow-sm);
		color: var(--ca-text-primary);
		font: inherit;
		cursor: pointer;
	}
	.seats2 {
		--mesa-w: 13cqi;
		--mesa-h: 12.5cqi;
		border-radius: var(--ca-radius-pill);
	}
	.seats6 {
		--mesa-w: 24cqi;
	}
	strong {
		font-size: 4.4cqi;
		line-height: var(--ca-line-height-tight);
	}
	.line {
		font-size: max(3cqi, var(--ca-font-size-caption));
		font-variant-numeric: tabular-nums;
		line-height: 1.2;
	}
	.seated {
		border-color: var(--ca-brand-fill);
		background: var(--ca-brand-fill);
		color: var(--ca-brand-contrast);
	}
	.bill {
		background: color-mix(in oklab, var(--ca-semantic-warning) 38%, var(--ca-surface-base));
		color: var(--ca-text-primary);
	}
	.reserved {
		border: var(--ca-border-width) dashed var(--ca-brand-main);
		background: color-mix(in oklab, var(--ca-brand-main) 14%, var(--ca-surface-raised));
	}
	.selected,
	.best {
		outline: var(--ca-border-width-strong) solid var(--ca-text-primary);
		outline-offset: var(--ca-space-2);
	}
	.match {
		border-color: var(--ca-brand-main);
		box-shadow: 0 0 0 var(--ca-space-1) color-mix(in oklab, var(--ca-brand-main) 35%, transparent);
	}
	.table.dim {
		border-color: transparent;
		box-shadow: none;
		background: transparent;
		color: var(--ca-text-secondary);
	}
	.table:focus-visible {
		outline: var(--ca-border-width-strong) solid var(--ca-focus-ring);
		outline-offset: var(--ca-space-2);
	}
	.chairs {
		position: absolute;
		inset-inline: 0;
		display: flex;
		justify-content: space-evenly;
		pointer-events: none;
	}
	.top {
		bottom: calc(100% + 0.6cqi);
	}
	.bottom {
		top: calc(100% + 0.6cqi);
	}
	i {
		width: var(--mesa-chair);
		height: calc(var(--mesa-chair) / 2);
		border-radius: var(--ca-radius-sm);
		background: var(--ca-action-selected);
	}
</style>
