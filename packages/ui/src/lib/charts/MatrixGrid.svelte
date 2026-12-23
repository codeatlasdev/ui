<script lang="ts" module>
	export type MatrixTone = "neutral" | "success" | "warning" | "error" | "info" | "brand";
	export interface MatrixCell {
		/** Written in the cell. Without it the cell shows the icon of its tone. */
		text?: string;
		tone?: MatrixTone;
		/** 0 to 1: how strong the tone is (a retention heat map). Default: full. */
		level?: number;
		/** The detail: shown under the grid on hover or focus, and said after the value. */
		tip?: string;
	}
</script>

<script lang="ts">
	/**
	 * MatrixGrid: rows by columns of values or states, such as a goal per person per day or a retention
	 * cohort. A real table (no chart library): sticky row headers on a phone, arrow keys between cells when
	 * `onselect` is set, and a state never told by colour alone. One row is a day strip.
	 *
	 *   <MatrixGrid label="Daily goal" rows={people} columns={days} cell={(r, c) => ({ tone: "success" })} />
	 */
	import type { HTMLAttributes } from "svelte/elements";
	import { scrollFocusable } from "../actions/scroll-focusable.js";

	/** Other attributes go to the root `<div>`. */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "children" | "onselect"> {
		/** Accessible name of the table. */
		label: string;
		rows: string[];
		columns: string[];
		/** The cell at a row and column index; `null` is empty. */
		cell: (row: number, column: number) => MatrixCell | null;
		/** A cell was picked: cells become buttons. */
		onselect?: (row: number, column: number) => void;
		/** A row header was picked: it becomes a button. */
		onrowselect?: (row: number) => void;
		/** A last row, such as the averages: one value per column. */
		footer?: { label: string; values: string[] };
		/** What each tone means, listed under the grid and said for a cell without text. */
		legend?: { tone: MatrixTone; label: string }[];
		class?: string;
	}

	let { label, rows, columns, cell, onselect, onrowselect, footer, legend, class: className = "", ...rest }: Props = $props();

	const ICONS: Record<MatrixTone, string> = { neutral: "–", success: "✓", warning: "◐", error: "✕", info: "•", brand: "•" };
	const meaning = (tone?: MatrixTone) => legend?.find((l) => l.tone === tone)?.label;
	const said = (c: MatrixCell) => [c.text ?? meaning(c.tone) ?? c.tone, c.tip].filter(Boolean).join(", ");

	let active = $state<[number, number]>([0, 0]);
	let shown = $state("");
	// The one tab stop is the last focused cell, or the first there is.
	const stop = $derived.by(() => {
		if (rows[active[0]] !== undefined && columns[active[1]] !== undefined && cell(...active)) return active.join();
		for (let r = 0; r < rows.length; r++)
			for (let c = 0; c < columns.length; c++) if (cell(r, c)) return `${r},${c}`;
		return "";
	});

	const STEPS: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

	/** Arrows walk the grid and jump over empty cells; Home and End go to the ends of the row. */
	function onkeydown(event: KeyboardEvent, row: number, column: number) {
		const end = event.key === "Home" ? [0, 1] : event.key === "End" ? [columns.length - 1, -1] : undefined;
		const step = end ? [0, end[1]] : STEPS[event.key];
		if (!step) return;
		event.preventDefault();
		const table = (event.currentTarget as HTMLElement).closest("table");
		for (let r = row + (end ? 0 : step[0]), c = end ? end[0] : column + step[1]; rows[r] !== undefined && columns[c] !== undefined; r += step[0], c += step[1]) {
			const next = table?.querySelector<HTMLElement>(`[data-at="${r},${c}"]`);
			if (next) return next.focus();
		}
	}
</script>

{#snippet content(c: MatrixCell)}
	{#if c.text !== undefined}{c.text}{:else}<span aria-hidden="true">{ICONS[c.tone ?? "neutral"]}</span>{/if}
{/snippet}

<div {...rest} class="ca-matrix {className}">
	<div class="ca-x-matrix-scroll" {@attach scrollFocusable()}>
		<table aria-label={label}>
			<thead>
				<tr>
					<th scope="col"><span class="ca-sr-only">{label}</span></th>
					{#each columns as column, c (c)}<th scope="col">{column}</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as row, r (r)}
					<tr>
						<th scope="row">
							{#if onrowselect}<button type="button" onclick={() => onrowselect(r)}>{row}</button>{:else}{row}{/if}
						</th>
						{#each columns as column, c (c)}
							{@const at = cell(r, c)}
							<td data-tone={at?.tone} style={at?.level === undefined ? undefined : `--ca-x-level:${at.level}`}>
								{#if at && onselect}
									<button
										type="button"
										data-at="{r},{c}"
										tabindex={stop === `${r},${c}` ? 0 : -1}
										aria-label="{row}, {column}: {said(at)}"
										onclick={() => onselect(r, c)}
										onkeydown={(e) => onkeydown(e, r, c)}
										onfocus={() => ((active = [r, c]), (shown = `${row}, ${column}: ${said(at)}`))}
										onpointerenter={() => (shown = `${row}, ${column}: ${said(at)}`)}
									>{@render content(at)}</button>
								{:else if at}
									<!-- svelte-ignore a11y_no_static_element_interactions -->
									<span onpointerenter={() => (shown = `${row}, ${column}: ${said(at)}`)}>
										{@render content(at)}
										{#if at.text === undefined || at.tip}<span class="ca-sr-only">{said(at)}</span>{/if}
									</span>
								{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
			{#if footer}
				<tfoot>
					<tr>
						<th scope="row">{footer.label}</th>
						{#each columns as _, c (c)}<td>{footer.values[c] ?? ""}</td>{/each}
					</tr>
				</tfoot>
			{/if}
		</table>
	</div>
	<!-- The detail of the cell under the pointer or focus, also on touch; the cell's own name says it to a screen reader. -->
	{#if onselect || legend === undefined}
		<p class="ca-x-matrix-detail" aria-hidden="true">{shown}</p>
	{/if}
	{#if legend}
		<ul class="ca-x-matrix-legend">
			{#each legend as item (item.label)}
				<li><span data-tone={item.tone} aria-hidden="true">{ICONS[item.tone]}</span>{item.label}</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.ca-matrix {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-2);
		min-width: 0;
	}
	.ca-x-matrix-scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: separate;
		border-spacing: var(--ca-space-0-5);
		font-size: var(--ca-font-size-caption);
		font-variant-numeric: tabular-nums;
		color: var(--ca-text-primary);
	}
	th {
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-secondary);
		white-space: nowrap;
	}
	th:first-child {
		position: sticky;
		inset-inline-start: 0;
		z-index: 1;
		background: var(--ca-surface-fill, var(--ca-bg-body));
		text-align: start;
		padding-inline-end: var(--ca-space-2);
	}
	td {
		min-width: var(--ca-space-8);
		height: var(--ca-space-8);
		text-align: center;
		border-radius: var(--ca-radius-sm);
		white-space: nowrap;
	}
	[data-tone] {
		--ca-x-tone: var(--ca-text-secondary);
		background: color-mix(in oklab, var(--ca-x-tone) calc(8% + var(--ca-x-level, 1) * 24%), transparent);
	}
	[data-tone="success"] { --ca-x-tone: var(--ca-semantic-success); }
	[data-tone="warning"] { --ca-x-tone: var(--ca-semantic-warning); }
	[data-tone="error"] { --ca-x-tone: var(--ca-semantic-error); }
	[data-tone="info"] { --ca-x-tone: var(--ca-semantic-info); }
	[data-tone="brand"] { --ca-x-tone: var(--ca-brand-main); }
	button {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		padding: 0 var(--ca-space-1);
		border: 0;
		border-radius: inherit;
		background: none;
		color: inherit;
		font: inherit;
	}
	button:hover { background: var(--ca-action-hover); }
	button:focus-visible { outline: var(--ca-border-width-strong) solid var(--ca-brand-main); outline-offset: calc(-1 * var(--ca-border-width-strong)); }
	.ca-x-matrix-detail {
		margin: 0;
		min-height: 1lh;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.ca-x-matrix-legend {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-1) var(--ca-space-4);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
	.ca-x-matrix-legend li { display: inline-flex; align-items: center; gap: var(--ca-space-1-5); }
	.ca-x-matrix-legend span { display: grid; place-items: center; inline-size: var(--ca-space-4); block-size: var(--ca-space-4); border-radius: var(--ca-radius-xs); color: var(--ca-text-primary); }
	@media (forced-colors: active) {
		td[data-tone] { outline: var(--ca-border-width) solid CanvasText; }
	}
</style>
