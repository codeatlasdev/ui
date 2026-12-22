<script lang="ts">
	import '../native-control.css';
	import { Check, Minus } from "@lucide/svelte";
	import type { HTMLInputAttributes } from "svelte/elements";

	interface Props
		extends Omit<
			HTMLInputAttributes,
			"checked" | "class" | "children" | "onchange" | "type" | "value" | "group" | "aria-label" | "aria-labelledby"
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

<div class="ca-checkbox-wrapper {className}">
	<!-- The native input is the control (role, keyboard, form, label association); the box around
	     it only paints. The input covers the box so the whole target is clickable. -->
	<span class="ca-checkbox" data-ca-ring data-ca-edge={dataState === "unchecked" || undefined} data-state={dataState} data-disabled={disabled ? "" : undefined}>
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
			{#if indeterminate}
				<Minus size={12} strokeWidth={3} />
			{:else if checked}
				<Check size={12} strokeWidth={3} />
			{/if}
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
  		gap: var(--ca-space-2);
  	}

  	:global(.ca-checkbox) {
  		position: relative;
  		width: calc(var(--ca-space-4) + var(--ca-space-0-5));
  		height: calc(var(--ca-space-4) + var(--ca-space-0-5));
  		border-radius: var(--ca-radius-xs);
  		border: var(--ca-border-width-strong) solid var(--ca-outline-control);
  		background: transparent;
  		display: flex;
  		align-items: center;
  		justify-content: center;
  		cursor: pointer;
  		flex-shrink: 0;
  		padding: 0;
  		transition:
  			background var(--ca-paint-fast) var(--ca-ease-standard),
  			border-color var(--ca-paint-fast) var(--ca-ease-standard);
  	}

  	:global(.ca-checkbox[data-state="checked"]),
  	:global(.ca-checkbox[data-state="indeterminate"]) {
  		background: var(--ca-state-indicator);
  		border-color: var(--ca-state-indicator);
  	}

  	/* Disabled from tokens, not opacity: the box edge and mark keep a defined contrast. */
  	:global(.ca-checkbox[data-disabled]) {
  		cursor: not-allowed;
  		border-color: var(--ca-outline-default);
  		color: var(--ca-text-disabled);
  	}
  	:global(.ca-checkbox[data-disabled][data-state="checked"]),
  	:global(.ca-checkbox[data-disabled][data-state="indeterminate"]) {
  		background: var(--ca-text-disabled);
  		border-color: var(--ca-text-disabled);
  		color: var(--ca-surface-raised);
  	}

  	:global(.ca-checkbox__input) {
  		cursor: inherit;
  	}

  	:global(.ca-checkbox__indicator) {
  		display: flex;
  		align-items: center;
  		justify-content: center;
  		color: var(--ca-focus-ring-contrast);
  		width: 100%;
  		height: 100%;
  		pointer-events: none;
  	}

  	.ca-checkbox__label {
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
