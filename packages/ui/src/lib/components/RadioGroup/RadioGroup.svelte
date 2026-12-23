<script lang="ts" module>
	export interface RadioItem {
		value: string;
		label: string;
		/** Secondary line, shown in `variant="cards"`. */
		description?: string;
		/** A price or a count, on the card's title line ("R$ 40 / week"). `variant="cards"`. */
		meta?: string;
		/** Why it cannot be chosen: disables the option and says so under it, read with it. */
		disabledReason?: string;
		disabled?: boolean;
	}
</script>

<script lang="ts" generics="T extends RadioItem = RadioItem">
	import '../native-control.css';
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import RadioCard from "./RadioCard.svelte";

	/** Other attributes go to the root `<div>`. */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "style" | "aria-label" | "onchange" | "role" | "aria-orientation" | "aria-disabled"> {
		value?: string;
		items: T[];
		/** Native `name` of the radios, so the value is part of `FormData` on a plain form submit. */
		name?: string;
		orientation?: 'vertical' | 'horizontal';
		/**
		 * `list` (default): radio + label rows. `cards`: each option is a selectable card
		 * (label + description) in a responsive grid; the whole card is the hit area and only
		 * the selected one is emphasized.
		 */
		variant?: 'list' | 'cards';
		/**
		 * `variant="cards"` only. `auto` (default): as many columns as fit, and a short list stretches its
		 * cards over the whole row. `1`: one card per row at full width. `2` / `3`: at most that many per
		 * row, fewer when the container is too narrow for the cards' minimum width. A CSS length
		 * (`"5rem"`) is the minimum width of a card: small tiles fill the row and keep their size.
		 */
		columns?: 1 | 2 | 3 | 'auto' | (string & {});
		/**
		 * `variant="cards"` only: draws the inside of the card (a theme, a thumbnail) in place of the
		 * label and the description, which stay its accessible name and description.
		 */
		item?: Snippet<[{ item: T; selected: boolean }]>;
		disabled?: boolean;
		class?: string;
		style?: string;
		'aria-label'?: string;
		onchange?: (value: string) => void;
	}

	let {
		value = $bindable(''),
		items,
		name,
		orientation = 'vertical',
		variant = 'list',
		columns = 'auto',
		item,
		disabled = false,
		class: className = '',
		style,
		'aria-label': ariaLabel,
		onchange,
		...rest
	}: Props = $props();

	// Per-instance ids: two groups with the same values on one page must not share label targets.
	// Without `name` the same id is the native radios' name: that is what makes them one group.
	const uid = $props.id();
	const groupName = $derived(name ?? uid);

	const cards = $derived(variant === 'cards' && columns !== 'auto');
	const minWidth = $derived(cards && typeof columns === 'string' ? `--ca-radio-card-min: min(100%, ${columns})` : undefined);

	function select(v: string) {
		value = v;
		onchange?.(v);
	}
</script>

<div {...rest}
	role="radiogroup"
	aria-label={ariaLabel}
	aria-orientation={orientation}
	aria-disabled={disabled ? 'true' : undefined}
	data-orientation={orientation}
	data-disabled={disabled ? '' : undefined}
	data-columns={minWidth ? 'fill' : cards ? columns : undefined}
	style={[minWidth, style].filter(Boolean).join('; ') || undefined}
	class="ca-radio-group ca-radio-group--{orientation} ca-radio-group--{variant} {className}"
>
	{#each items as option (option.value)}
		{@const checked = value === option.value}
		{@const off = disabled || !!option.disabled || !!option.disabledReason}
		{#if variant === 'cards'}
			<RadioCard {option} {checked} disabled={off} name={groupName} descId="{uid}-{option.value}-d" {item} onselect={select} />
		{:else}
			<div class="ca-radio-item">
				<span
					class="ca-radio-input"
					data-ca-ring
					data-ca-edge={!checked || undefined}
					data-state={checked ? 'checked' : 'unchecked'}
					data-disabled={off ? '' : undefined}
				>
					<input
						type="radio"
						name={groupName}
						value={option.value}
						id="{uid}-{option.value}"
						class="ca-radio-input__native ca-x-native-control"
						{checked}
						aria-checked={checked}
						disabled={off}
						onchange={() => select(option.value)}
					/>
					<span class="ca-radio-indicator" aria-hidden="true"></span>
				</span>
				<label for="{uid}-{option.value}" class={['ca-radio-label', { 'ca-radio-label--disabled': off }]}
				>{option.label}{#if option.disabledReason}<span class="ca-radio-label__reason">{option.disabledReason}</span>{/if}</label>
			</div>
		{/if}
	{/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  	:global(.ca-radio-group) {
  		display: flex;
  		gap: var(--ca-space-2);
  	}

  	:global(.ca-radio-group--vertical) {
  		flex-direction: column;
  	}

  	:global(.ca-radio-group--horizontal) {
  		flex-direction: row;
  		flex-wrap: wrap;
  	}

  	.ca-radio-item {
  		display: flex;
  		align-items: center;
  		gap: var(--ca-space-2-5);
  		cursor: pointer;
  	}

  	:global(.ca-radio-input) {
  		position: relative;
  		width: calc(var(--ca-space-4) + var(--ca-space-0-5));
  		height: calc(var(--ca-space-4) + var(--ca-space-0-5));
  		border-radius: 50%;
  		border: var(--ca-border-width-strong) solid var(--ca-outline-control);
  		background: transparent;
  		cursor: pointer;
  		display: flex;
  		align-items: center;
  		justify-content: center;
  		flex-shrink: 0;
  		transition: border-color var(--ca-paint-fast) var(--ca-ease-standard);
  	}

  	:global(.ca-radio-input[data-state="checked"]) {
  		border-color: var(--ca-state-indicator);
  	}

  	:global(.ca-radio-indicator) {
  		width: var(--ca-space-2);
  		height: var(--ca-space-2);
  		border-radius: 50%;
  		background: var(--ca-state-indicator);
  		display: block;
  	}

  	/* The dot only exists while checked (the control used to render it only then). */
  	:global(.ca-radio-input[data-state="unchecked"] .ca-radio-indicator) {
  		visibility: hidden;
  	}

  	:global(.ca-radio-input[data-disabled]) {
  		border-color: var(--ca-outline-default);
  		color: var(--ca-text-disabled);
  		cursor: not-allowed;
  	}

  	/* The native radio is the control; it covers its painted circle and stays invisible. */
  	:global(.ca-radio-input__native) {
  		cursor: inherit;
  	}

  	.ca-radio-label {
  		font-size: var(--ca-font-size-body1);
  		color: var(--ca-text-primary);
  		cursor: pointer;
  		user-select: none;
  	}

  	.ca-radio-label__reason {
  		display: block;
  		font-size: var(--ca-font-size-caption);
  		color: var(--ca-text-secondary);
  	}

  	.ca-radio-label--disabled {
  		color: var(--ca-text-disabled);
  		cursor: not-allowed;
  	}

  	/* ── Cards ─────────────────────────────────────────────────────────── */
  	/* `auto-fit`, not `auto-fill`: empty tracks collapse, so two cards in a wide dialog share the row instead
  	   of leaving it dead (#1062). `data-columns` caps the count: a track is never narrower than 1/N of the
  	   row, and below the cards' minimum width (`--ca-radio-card-min`) the grid still drops to fewer columns. */
  	:global(.ca-radio-group--cards) {
  		--ca-radio-card-min: min(100%, calc(var(--ca-space-24) * 1.75));
  		--rg-cols: 1;
  		display: grid;
  		grid-template-columns: repeat(auto-fit, minmax(var(--ca-radio-card-min), 1fr));
  		gap: var(--ca-space-2);
  	}
  	:global(.ca-radio-group--cards[data-columns]) {
  		grid-template-columns: repeat(
  			auto-fit,
  			minmax(
  				max(
  					var(--ca-radio-card-min),
  					calc((100% - (var(--rg-cols) - 1) * var(--ca-space-2)) / var(--rg-cols))
  				),
  				1fr
  			)
  		);
  	}
  	/* A minimum width: `auto-fill` keeps two thumbnails at their size instead of stretching them over the row. */
  	:global(.ca-radio-group--cards[data-columns='fill']) {
  		grid-template-columns: repeat(auto-fill, minmax(var(--ca-radio-card-min), 1fr));
  	}
  	:global(.ca-radio-group--cards[data-columns='2']) { --rg-cols: 2; }
  	:global(.ca-radio-group--cards[data-columns='3']) { --rg-cols: 3; }
}
</style>
