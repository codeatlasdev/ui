<script lang="ts" generics="T extends RadioItem = RadioItem">
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { Check, Minus } from '@lucide/svelte';
	import { checkboxGroup } from '../../i18n/groups/checkboxGroup.js';
	import { useMessages } from '../../i18n/state.svelte.js';
	import Checkbox from '../Checkbox/Checkbox.svelte';
	import RadioCard from '../RadioGroup/RadioCard.svelte';
	import type { RadioItem } from '../RadioGroup/RadioGroup.svelte';
	import '../RadioGroup/radio-group.css';

	/**
	 * Several choices out of a few, with the items of `RadioGroup`: title, `description`, `meta` (a price),
	 * `disabled` / `disabledReason`. `variant="cards"` makes each option a selectable card. A press anywhere on a
	 * row toggles it; `readonly` shows the same rows as facts. Other attributes go to the root `<div>`.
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
		/** Shows what is on and off with no checkbox to press; the chosen values still submit under `name`. */
		readonly?: boolean;
		/** Visible name of the group, above the rows. */
		label?: string;
		class?: string;
		/** Names a group with no visible `label`. */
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
		readonly = false,
		label,
		class: className = '',
		'aria-label': ariaLabel,
		onchange,
		...rest
	}: Props = $props();

	const uid = $props.id();
	const t = useMessages(checkboxGroup);

	/** The description and the reason of a list row, on the row itself: a press there is a press on the box. */
	function pressRow(e: MouseEvent & { currentTarget: HTMLElement }) {
		if (!(e.target as Element).closest('input, label, a, button')) e.currentTarget.querySelector('input')?.click();
	}

	function toggle(picked: string) {
		const on = new Set(value);
		if (!on.delete(picked)) on.add(picked);
		value = items.map((i) => i.value).filter((v) => on.has(v));
		onchange?.(value);
	}
</script>

{#snippet rows()}
	{#each items as option, i (option.value)}
		{@const checked = value.includes(option.value)}
		{@const off = disabled || !!option.disabled || !!option.disabledReason}
		{#if variant === 'cards'}
			<RadioCard multiple {option} {checked} disabled={off} {name} descId="{uid}-{i}" {item} onselect={toggle} />
		{:else}
			<!-- The box is the control; the row only widens its hit area. -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="ca-checkbox-group__row" data-disabled={off ? '' : undefined} onclick={pressRow}>
				<Checkbox
					label={option.label}
					{name}
					value={option.value}
					{checked}
					disabled={off}
					aria-describedby={[option.description && `${uid}-${i}-d`, option.disabledReason && `${uid}-${i}-why`].filter(Boolean).join(' ') || undefined}
					onchange={() => toggle(option.value)}
				/>
				{#if option.description}<span id="{uid}-{i}-d" class="ca-checkbox-group__desc">{option.description}</span>{/if}
				{#if option.disabledReason}<span id="{uid}-{i}-why" class="ca-checkbox-group__reason">{option.disabledReason}</span>{/if}
			</div>
		{/if}
	{/each}
{/snippet}

<div
	{...rest}
	role="group"
	aria-label={label ? undefined : ariaLabel}
	aria-labelledby={label ? `${uid}-name` : undefined}
	data-columns={variant === 'cards' && columns !== 'auto' ? columns : undefined}
	class={label
		? ['ca-checkbox-group-box', className]
		: ['ca-radio-group', 'ca-radio-group--vertical', `ca-radio-group--${variant}`, 'ca-checkbox-group', className]}
>
	{#if label}<span id="{uid}-name" class="ca-checkbox-group__label">{label}</span>{/if}
	{#if readonly}
		<ul class={['ca-checkbox-group__facts', `ca-checkbox-group__facts--${variant}`]}>
			{#each items as option (option.value)}
				{@const on = value.includes(option.value)}
				<li class="ca-checkbox-group__fact" data-on={on ? '' : undefined}>
					{#if on}<Check size={16} aria-hidden="true" />{:else}<Minus size={16} aria-hidden="true" />{/if}
					<span>
						<span class="ca-checkbox-group__name">{option.label}<span class="ca-sr-only">, {on ? t().checkboxGroup.selected : t().checkboxGroup.notSelected}</span></span>
						{#if option.description}<span class="ca-checkbox-group__about">{option.description}</span>{/if}
					</span>
					{#if on && name}<input type="hidden" {name} value={option.value} />{/if}
				</li>
			{/each}
		</ul>
	{:else if label}
		<div
			class={['ca-radio-group', 'ca-radio-group--vertical', `ca-radio-group--${variant}`, 'ca-checkbox-group']}
			data-columns={variant === 'cards' && columns !== 'auto' ? columns : undefined}
		>{@render rows()}</div>
	{:else}
		{@render rows()}
	{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-checkbox-group-box { display: flex; flex-direction: column; gap: var(--ca-space-2); }
	.ca-checkbox-group__label { font-size: var(--ca-font-size-label); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
	.ca-checkbox-group__row { cursor: pointer; }
	.ca-checkbox-group__row[data-disabled] { cursor: not-allowed; }
	.ca-checkbox-group__desc,
	.ca-checkbox-group__reason {
		display: block;
		/* Under the name, past the box and its gap. */
		padding-inline-start: calc(var(--ca-space-5) + var(--ca-space-2-5));
		font-size: var(--ca-font-size-caption);
		line-height: var(--ca-line-height-snug);
		color: var(--ca-text-secondary);
	}
	.ca-checkbox-group__desc { padding-block-end: var(--ca-space-1); }
	.ca-checkbox-group__facts { display: flex; flex-direction: column; gap: var(--ca-space-2); margin: 0; padding: 0; list-style: none; }
	.ca-checkbox-group__fact { display: flex; gap: var(--ca-space-2-5); align-items: flex-start; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
	.ca-checkbox-group__fact :global(svg) { flex: none; margin-block-start: var(--ca-space-0-5); }
	.ca-checkbox-group__fact[data-on] { color: var(--ca-text-primary); }
	.ca-checkbox-group__facts--cards .ca-checkbox-group__fact { padding: var(--ca-space-3); border: var(--ca-border-width) solid var(--ca-outline-subtle); border-radius: var(--ca-radius-md); }
	.ca-checkbox-group__name,
	.ca-checkbox-group__about { display: block; }
	.ca-checkbox-group__about { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
}
</style>
