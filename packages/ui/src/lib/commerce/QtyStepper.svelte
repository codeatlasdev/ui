<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { Minus, Plus } from "@lucide/svelte";
	import { commerce } from "../i18n/groups/commerce.js";
	import { useMessages } from "../i18n/state.svelte.js";
	import { announce } from "../utils/announce.js";
	import { uid } from "../utils/uid.js";
	import { snapQty, stepQty } from "./model.js";

	/**
	 * QtyStepper: a quantity with minus and plus buttons and a typed field, for a product page or a cart
	 * line. `min` and `multiple` are enforced everywhere: a button steps to the next multiple and stops at the
	 * bounds, a typed number is rounded to the nearest allowed one when the field is left or Enter is pressed.
	 * At a bound a button stays focusable and says why nothing moved. The new value is announced; when it was corrected the rule is announced too ("Sold in multiples of 6").
	 *
	 *   <QtyStepper bind:value={qty} min={6} multiple={6} max={120} label="Boxes of tiles" />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "onchange" | "class" | "role" | "aria-label"> {
		/** The quantity. Bindable. */
		value?: number;
		/** Smallest quantity. Default 1. */
		min?: number;
		/** Largest quantity. Default none. */
		max?: number;
		/** Quantities are multiples of this, such as the units in a box. Default 1. */
		multiple?: number;
		/** Count the steps from here instead of zero: `stepFrom={min}` allows min, min + multiple, and so on. Default 0. */
		stepFrom?: number;
		/** Names the field and the buttons. Default "Quantity"; give the product name where several steppers share a page. */
		label?: string;
		disabled?: boolean;
		size?: "sm" | "md";
		/** The value changed to a valid quantity (a click, a key, or a typed number accepted). */
		onchange?: (value: number) => void;
		class?: string;
	}

	let {
		value = $bindable(1),
		min = 1,
		max,
		multiple = 1,
		stepFrom = 0,
		label,
		disabled = false,
		size = "md",
		onchange,
		class: className = "",
		...rest
	}: Props = $props();
	const t = useMessages(commerce);

	const name = $derived(label ?? t().commerce.quantity);
	const rules = $derived({ min, max, multiple, stepFrom });
	const atMin = $derived(value <= snapQty(Number.NEGATIVE_INFINITY, rules));
	const atMax = $derived(max !== undefined && value >= snapQty(Number.POSITIVE_INFINITY, rules));
	/** The rule in words: with a `stepFrom`, the steps do not fall on multiples. */
	const rule = $derived(stepFrom ? t().commerce.stepsFrom(`${multiple}`, `${snapQty(Number.NEGATIVE_INFINITY, rules)}`) : t().commerce.multipleOf(`${multiple}`));
	const hintId = uid("ca-qty");
	// Typing keeps its own text; null shows the committed value.
	let draft = $state<string | null>(null);

	function commit(next: number, said?: string): void {
		const changed = next !== value;
		value = next;
		draft = null;
		if (changed) onchange?.(next);
		announce(said ? `${t().commerce.quantitySet(String(next))}. ${said}` : t().commerce.quantitySet(String(next)));
	}

	function press(direction: 1 | -1): void {
		if (disabled) return;
		const next = stepQty(value, direction, rules);
		// A press at a bound says why nothing moved, instead of staying silent.
		if (next === value) {
			announce(direction === 1 ? t().commerce.atMax(String(value)) : t().commerce.atMin(String(value)));
			return;
		}
		commit(next);
	}

	function accept(): void {
		if (draft === null) return;
		const typed = Number(draft.replace(/\s/g, "").replace(",", "."));
		const next = snapQty(typed, rules);
		const off = Number.isFinite(typed) && next !== typed;
		commit(next, off && multiple > 1 ? rule : undefined);
	}

	function onkeydown(e: KeyboardEvent): void {
		if (e.key === "ArrowUp") press(1);
		else if (e.key === "ArrowDown") press(-1);
		else if (e.key === "Enter") accept();
		else return;
		e.preventDefault();
	}
</script>

<div {...rest} class="ca-qty {className}" role="group" aria-label={name} data-size={size} data-disabled={disabled ? "" : undefined}>
	<button
		type="button"
		class="ca-qty__btn"
		aria-label={t().commerce.decrease(name)}
		{disabled}
		data-limit={atMin ? "" : undefined}
		onclick={() => press(-1)}
	>
		<Minus size={16} aria-hidden="true" />
	</button>
	<input
		class="ca-qty__input"
		type="text"
		inputmode="numeric"
		role="spinbutton"
		autocomplete="off"
		aria-label={name}
		aria-valuenow={value}
		aria-valuemin={min}
		aria-valuemax={max}
		aria-describedby={multiple > 1 ? hintId : undefined}
		{disabled}
		value={draft ?? String(value)}
		oninput={(e) => (draft = e.currentTarget.value)}
		onblur={accept}
		{onkeydown}
	/>
	<button
		type="button"
		class="ca-qty__btn"
		aria-label={t().commerce.increase(name)}
		{disabled}
		data-limit={atMax ? "" : undefined}
		onclick={() => press(1)}
	>
		<Plus size={16} aria-hidden="true" />
	</button>
	{#if multiple > 1}<span id={hintId} class="ca-sr-only">{rule}</span>{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-qty {
		--ca-qty-height: var(--ca-control-height);
		display: inline-flex;
		align-items: stretch;
		box-sizing: border-box;
		block-size: var(--ca-qty-height);
		border: var(--ca-border-width) solid var(--ca-outline-default);
		border-radius: var(--ca-radius-md);
	}
	.ca-qty[data-size="sm"] { --ca-qty-height: var(--ca-control-height-sm); }
	.ca-qty__btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		inline-size: var(--ca-qty-height);
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ca-text-primary);
		font: inherit;
		transition: background var(--ca-paint-fast) var(--ca-ease-standard);
	}
	.ca-qty__btn:first-child { border-start-start-radius: var(--ca-radius-md); border-end-start-radius: var(--ca-radius-md); }
	.ca-qty__btn:nth-of-type(2) { border-start-end-radius: var(--ca-radius-md); border-end-end-radius: var(--ca-radius-md); }
	.ca-qty__btn:hover { background: var(--ca-action-hover); }
	.ca-qty__btn:active { background: var(--ca-action-selected); }
	.ca-qty__btn[data-limit] { color: var(--ca-text-hint); }
	.ca-qty__btn:disabled { color: var(--ca-text-disabled); background: transparent; }
	.ca-qty__input {
		box-sizing: border-box;
		inline-size: var(--ca-qty-input-width, 3.5rem);
		min-inline-size: 0;
		padding: 0;
		border: 0;
		border-inline: var(--ca-border-width) solid var(--ca-outline-subtle);
		background: transparent;
		color: var(--ca-text-primary);
		font: inherit;
		font-size: max(var(--ca-input-font-floor), var(--ca-font-size-body1));
		font-variant-numeric: tabular-nums;
		text-align: center;
	}
	.ca-qty[data-disabled] { opacity: var(--ca-qty-opacity, 0.6); }
	@media (pointer: coarse) {
		.ca-qty { --ca-qty-height: var(--ca-touch-target); }
	}
	@media (prefers-reduced-motion: reduce) {
		.ca-qty__btn { transition: none; }
	}
}
</style>
