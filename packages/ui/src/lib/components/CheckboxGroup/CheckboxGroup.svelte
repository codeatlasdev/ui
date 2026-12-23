<script lang="ts" generics="T extends RadioItem = RadioItem">
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import Checkbox from '../Checkbox/Checkbox.svelte';
	import RadioCard from '../RadioGroup/RadioCard.svelte';
	import RadioGroup, { type RadioItem } from '../RadioGroup/RadioGroup.svelte';

	/**
	 * Several choices out of a few, with the items of `RadioGroup`: title, `description`, `meta` (a price),
	 * `disabled` / `disabledReason`. `variant="cards"` makes each option a selectable card. Other attributes go to
	 * the root `<div>`.
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'onchange' | 'role' | 'aria-label'> {
		/** The chosen values, in the order of `items` (bindable). */
		value?: string[];
		items: T[];
		/** Native `name` of the checkboxes, so the values are part of `FormData`. */
		name?: string;
		/** `list` (default): checkbox + label rows. `cards`: each option is a selectable card in a grid. */
		variant?: 'list' | 'cards';
		/** `variant="cards"`: at most this many cards per row. `auto` (default): as many as fit. */
		columns?: 1 | 2 | 3 | 'auto';
		/** `variant="cards"`: draws the inside of the card; `label` and `description` stay its name and description. */
		item?: Snippet<[{ item: T; selected: boolean }]>;
		disabled?: boolean;
		class?: string;
		/** Names the group. */
		'aria-label'?: string;
		onchange?: (value: string[]) => void;
	}

	let {
		value = $bindable([]),
		items,
		name,
		variant = 'list',
		columns = 'auto',
		item,
		disabled = false,
		class: className = '',
		'aria-label': ariaLabel,
		onchange,
		...rest
	}: Props = $props();

	const uid = $props.id();

	function toggle(picked: string) {
		const on = new Set(value);
		if (!on.delete(picked)) on.add(picked);
		value = items.map((i) => i.value).filter((v) => on.has(v));
		onchange?.(value);
	}

	// The card styles live with `RadioGroup`: naming it keeps them loaded without a radio group on the page.
	void RadioGroup;
</script>

<div
	{...rest}
	role="group"
	aria-label={ariaLabel}
	data-columns={variant === 'cards' && columns !== 'auto' ? columns : undefined}
	class={['ca-radio-group', 'ca-radio-group--vertical', `ca-radio-group--${variant}`, 'ca-checkbox-group', className]}
>
	{#each items as option (option.value)}
		{@const checked = value.includes(option.value)}
		{@const off = disabled || !!option.disabled || !!option.disabledReason}
		{#if variant === 'cards'}
			<RadioCard multiple {option} {checked} disabled={off} name={name ?? uid} descId="{uid}-{option.value}" {item} onselect={toggle} />
		{:else}
			<div>
				<Checkbox
					label={option.label}
					{name}
					value={option.value}
					{checked}
					disabled={off}
					aria-describedby={option.disabledReason ? `${uid}-${option.value}-why` : undefined}
					onchange={() => toggle(option.value)}
				/>
				{#if option.disabledReason}<span id="{uid}-{option.value}-why" class="ca-checkbox-group__reason">{option.disabledReason}</span>{/if}
			</div>
		{/if}
	{/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-checkbox-group__reason {
		display: block;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
}
</style>
