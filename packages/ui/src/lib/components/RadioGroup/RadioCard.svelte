<script lang="ts" generics="T extends RadioItem">
	/** One option of `RadioGroup` / `CheckboxGroup` `variant="cards"` (internal): the native control under a card that is its hit area. */
	import type { Snippet } from "svelte";
	import { Check } from "@lucide/svelte";
	import type { RadioItem } from "./RadioGroup.svelte";

	interface Props {
		option: T;
		name?: string;
		descId: string;
		checked: boolean;
		disabled: boolean;
		item?: Snippet<[{ item: T; selected: boolean }]>;
		/** A checkbox, for a group that takes several. */
		multiple?: boolean;
		onselect: (value: string) => void;
	}

	let { option, name, descId, checked, disabled, item, multiple = false, onselect }: Props = $props();

	// The title names the control; the price, the description and the reason describe it.
	const describedBy = $derived(
		[option.meta && `${descId}-meta`, option.description && descId, option.disabledReason && `${descId}-why`]
			.filter(Boolean)
			.join(' ') || undefined
	);
</script>

<label
	class="ca-radio-card"
	data-ca-ring
	data-ca-edge={!checked || undefined}
	data-state={checked ? 'checked' : 'unchecked'}
	data-disabled={disabled ? '' : undefined}
	data-drawn={item ? '' : undefined}
>
	<input
		type={multiple ? 'checkbox' : 'radio'}
		{name}
		value={option.value}
		class="ca-radio-card__input"
		{checked}
		aria-checked={checked}
		{disabled}
		aria-label={item ? option.label : undefined}
		aria-labelledby={item ? undefined : `${descId}-name`}
		aria-describedby={describedBy}
		onchange={() => onselect(option.value)}
	/>
	{#if item}
		{@render item({ item: option, selected: checked })}
		{#if option.meta}<span id="{descId}-meta" class="ca-sr-only">{option.meta}</span>{/if}
	{:else}
		<span class="ca-radio-card__head">
			{#if multiple}
				<span class="ca-radio-card__box" aria-hidden="true">{#if checked}<Check size={12} strokeWidth={3} />{/if}</span>
			{:else}
				<span class="ca-radio-input" aria-hidden="true"><span class="ca-radio-indicator"></span></span>
			{/if}
			<span id="{descId}-name" class="ca-radio-card__label">{option.label}</span>
			{#if option.meta}<span id="{descId}-meta" class="ca-radio-card__meta">{option.meta}</span>{/if}
		</span>
	{/if}
	{#if option.description}
		<span id={descId} class={item ? 'ca-sr-only' : 'ca-radio-card__desc'}>{option.description}</span>
	{/if}
	{#if option.disabledReason}
		<span id="{descId}-why" class={item ? 'ca-sr-only' : 'ca-radio-card__reason'}>{option.disabledReason}</span>
	{/if}
</label>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  	:global(.ca-radio-card) {
  		position: relative;
  		display: grid;
  		align-content: start;
  		gap: var(--ca-space-1);
  		min-height: var(--ca-touch-target);
  		padding: var(--ca-space-3);
  		border: var(--ca-border-width) solid var(--ca-outline-subtle);
  		border-radius: var(--ca-radius-md);
  		background: var(--ca-field-bg);
  		color: var(--ca-text-primary);
  		font: inherit;
  		text-align: start;
  		cursor: pointer;
  		transition:
  			border-color var(--ca-paint-fast) var(--ca-ease-standard),
  			background var(--ca-paint-fast) var(--ca-ease-standard);
  	}
  	:global(.ca-radio-card:hover:not([data-disabled])) { border-color: var(--ca-outline-default); }
  	:global(.ca-radio-card[data-state='checked']) {
  		border-color: var(--ca-state-indicator);
  		background: color-mix(in oklab, var(--ca-state-indicator) 8%, var(--ca-field-bg));
  		box-shadow: inset 0 0 0 var(--ca-border-width) var(--ca-state-indicator);
  	}
  	:global(.ca-radio-card[data-disabled]) {
  		background: var(--ca-action-disabled-bg);
  		border-color: var(--ca-outline-default);
  		color: var(--ca-text-disabled);
  		cursor: not-allowed;
  	}

  	/* Visually hidden but focusable/clickable: the card (a <label>) is the hit area. */
  	:global(.ca-radio-card__input) {
  		position: absolute;
  		inset: 0;
  		width: 100%;
  		height: 100%;
  		margin: 0;
  		opacity: 0;
  		cursor: inherit;
  	}

  	.ca-radio-card__head { display: flex; align-items: center; gap: var(--ca-space-2); min-width: 0; }
  	:global(.ca-radio-card .ca-radio-input) { display: inline-flex; }
  	:global(.ca-radio-card[data-state='checked'] .ca-radio-input) { border-color: var(--ca-state-indicator); }
  	:global(.ca-radio-card:not([data-state='checked']) .ca-radio-indicator) { visibility: hidden; }
  	.ca-radio-card__label {
  		font-weight: var(--ca-font-weight-semibold);
  		font-size: var(--ca-font-size-body2);
  		overflow-wrap: anywhere;
  	}
  	.ca-radio-card__meta {
  		margin-inline-start: auto;
  		padding-inline-start: var(--ca-space-2);
  		font-size: var(--ca-font-size-body2);
  		font-variant-numeric: tabular-nums;
  	}
  	.ca-radio-card__reason {
  		font-size: var(--ca-font-size-caption);
  		color: var(--ca-text-secondary);
  	}
  	.ca-radio-card__box {
  		display: inline-flex;
  		flex: none;
  		align-items: center;
  		justify-content: center;
  		width: calc(var(--ca-space-4) + var(--ca-space-0-5));
  		height: calc(var(--ca-space-4) + var(--ca-space-0-5));
  		border: var(--ca-border-width-strong) solid var(--ca-outline-control);
  		border-radius: var(--ca-radius-xs);
  	}
  	:global(.ca-radio-card[data-state='checked'] .ca-radio-card__box) {
  		border-color: var(--ca-state-indicator);
  		background: var(--ca-state-indicator);
  		color: var(--ca-surface-raised);
  	}
  	.ca-radio-card__desc {
  		font-size: var(--ca-font-size-caption);
  		line-height: var(--ca-line-height-snug);
  		color: var(--ca-text-secondary);
  	}

  	/* Drawn by the `item` snippet: the picture fills the card, and the ring is painted over it, inside the card,
  	   so a pick never changes a size. The inner line in the surface colour keeps the ring readable on any picture. */
  	:global(.ca-radio-card[data-drawn]) { padding: var(--ca-space-1); }
  	:global(.ca-radio-card[data-drawn][data-state='checked']) { box-shadow: none; }
  	:global(.ca-radio-card[data-drawn][data-state='checked'])::after {
  		content: '';
  		position: absolute;
  		inset: calc(-1 * var(--ca-border-width));
  		border-radius: inherit;
  		pointer-events: none;
  		box-shadow:
  			inset 0 0 0 var(--ca-border-width-strong) var(--ca-state-indicator),
  			inset 0 0 0 calc(var(--ca-border-width-strong) * 2) var(--ca-surface-raised);
  	}
  	/* Grey, not faded: a name the snippet draws stays legible. */
  	:global(.ca-radio-card[data-drawn][data-disabled] > :not(input)) { filter: grayscale(1); }
}
</style>
