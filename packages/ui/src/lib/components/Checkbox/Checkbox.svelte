<script lang="ts">
	import '../native-control.css';
	import '../choice-mark.css';
	import ChoiceMark from "../ChoiceMark.svelte";
	import type { HTMLInputAttributes } from "svelte/elements";

	interface Props
		extends Omit<
			HTMLInputAttributes,
			"checked" | "class" | "children" | "onchange" | "type" | "group" | "aria-label" | "aria-labelledby"
		> {
		checked?: boolean;
		indeterminate?: boolean;
		disabled?: boolean;
		label?: string;
		/** Keeps `label` for assistive tech only (`.ca-sr-only`), for a field in a toolbar, table or grid that already shows its name. */
		hideLabel?: boolean;
		/** Native `name`, so the checkbox is part of `FormData` on a plain form submit (value `on`). */
		name?: string;
		/** Accessible name when no visible `label` is rendered. */
		"aria-label"?: string;
		"aria-labelledby"?: string;
		class?: string;
		/** The input's `id`, generated when absent; the label's `for` follows it. */
		id?: string | null;
		/** The native `<input>`, to focus it or read it. */
		ref?: HTMLInputElement | null;
		/** `event` is the native `change` event. For Shift range selection read `shiftKey` in `onclick` (forwarded to the input, fires just before `change`). */
		onchange?: (checked: boolean, event: Event) => void;
	}

	let {
		checked = $bindable(false),
		indeterminate = false,
		disabled = false,
		label,
		hideLabel = false,
		name,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		class: className = "",
		id: idProp,
		ref = $bindable(null),
		onchange,
		...rest
	}: Props = $props();

	const generatedId = $props.id();
	// A caller's id replaces the generated one and the label follows it (#1313).
	const checkId = $derived(idProp || generatedId);

	const dataState = $derived(indeterminate ? "indeterminate" : checked ? "checked" : "unchecked");
</script>

<div class={["ca-checkbox-wrapper", { "ca-x-labelled": label && !hideLabel }, className]}>
	<!-- The native input is the control (role, keyboard, form, label association); the box around
	     it only paints. The input covers the box so the whole target is clickable. -->
	<span class="ca-checkbox ca-x-choice" data-ca-ring data-ca-edge={dataState === "unchecked" || undefined} data-state={dataState} data-disabled={disabled ? "" : undefined}>
		<input
			{...rest}
			bind:this={ref}
			id={checkId}
			{name}
			type="checkbox"
			class="ca-checkbox__input ca-x-native-control"
			{checked}
			{indeterminate}
			{disabled}
			aria-checked={indeterminate ? "mixed" : checked}
			aria-label={label ? undefined : ariaLabel}
			aria-labelledby={label ? undefined : ariaLabelledby}
			onchange={(e) => {
				checked = e.currentTarget.checked;
				onchange?.(checked, e);
			}}
		/>
		<span class="ca-checkbox__indicator" aria-hidden="true">
			<ChoiceMark />
		</span>
	</span>
	{#if label}
		<label for={checkId} class={['ca-checkbox__label', { 'ca-checkbox__label--disabled': disabled, 'ca-sr-only': hideLabel }]}>
			{label}
		</label>
	{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  	.ca-checkbox-wrapper {
  		display: inline-flex;
  		align-items: center;
  		gap: var(--ca-space-2-5);
  	}

  	/* A row with a name is a row of a list: its own height is the air between rows. A bare box (a table cell)
  	   adds none. */
  	.ca-checkbox-wrapper.ca-x-labelled { min-height: var(--ca-space-7); }
  	@media (pointer: coarse) {
  		.ca-checkbox-wrapper.ca-x-labelled { min-height: var(--ca-touch-target); }
  	}

  	:global(.ca-checkbox) {
  		position: relative;
  		cursor: pointer;
  		padding: 0;
  	}

  	:global(.ca-checkbox__input) {
  		cursor: inherit;
  	}

  	:global(.ca-checkbox__indicator) {
  		display: flex;
  		align-items: center;
  		justify-content: center;
  		width: 100%;
  		height: 100%;
  		pointer-events: none;
  	}

  	.ca-checkbox__label {
  		display: flex;
  		align-items: center;
  		align-self: stretch;
  		font-size: var(--ca-font-size-body2);
  		color: var(--ca-text-primary);
  		cursor: pointer;
  		user-select: none;
  	}

  	.ca-checkbox__label--disabled {
  		color: var(--ca-text-disabled);
  		cursor: not-allowed;
  	}
}
</style>
