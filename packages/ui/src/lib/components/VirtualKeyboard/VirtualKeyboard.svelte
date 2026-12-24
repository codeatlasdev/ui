<script lang="ts">
	import { ArrowBigUp, CornerDownLeft, Delete } from "@lucide/svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import { virtualKeyboard } from "../../i18n/groups/virtualKeyboard.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import {
		IDLE,
		type KeyboardLayout,
		type KeySpec,
		type KeyState,
		LAYOUTS,
		press,
	} from "./keyboard.js";

	/**
	 * VirtualKeyboard: an on-screen keyboard for a kiosk with no physical one. `layout="qwerty"` is
	 * the Brazilian one (ç, the digits, `-` `.` `@`, and the four accent keys `´ \` ^ ~` that compose with
	 * the next letter, like the dead keys of an ABNT2 keyboard); `layout="numeric"` is a 3x4 number pad.
	 * Keys are at least 56 px (`size` "md"), 72 px ("lg") or 96 px ("xl"). It edits `value` and never
	 * takes focus from the field you type into. Arrow keys, Enter and a remote work through `spatialNav`.
	 *
	 *   <VirtualKeyboard bind:value={name} onenter={save} />
	 *   <VirtualKeyboard layout="numeric" bind:value={qty} maxlength={3} size="lg" />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class" | "children"> {
		/** The text being typed. */
		value?: string;
		layout?: KeyboardLayout;
		/** Longest value; keys that would pass it do nothing. */
		maxlength?: number;
		/** Key height: "md" 56 px, "lg" 72 px, "xl" 96 px. Default "md". */
		size?: "md" | "lg" | "xl";
		disabled?: boolean;
		/** Accessible name of the keyboard. Default "Keyboard" or "Number pad". */
		label?: string;
		/** Runs for every key: the character typed, or "Backspace", "Clear", "Shift", "Enter", " ". `value` is already updated. */
		onkey?: (key: string, value: string) => void;
		/** The Enter key of the qwerty layout. */
		onenter?: (value: string) => void;
		class?: string;
	}

	let {
		value = $bindable(""),
		layout = "qwerty",
		maxlength,
		size = "md",
		disabled = false,
		label,
		onkey,
		onenter,
		class: className = "",
		...rest
	}: Props = $props();

	const t = useMessages(virtualKeyboard);
	const spec = $derived(LAYOUTS[layout]);
	let state = $state<KeyState>(IDLE);

	const NAMES: Record<string, "acute" | "grave" | "circumflex" | "tilde"> = {
		"´": "acute",
		"`": "grave",
		"^": "circumflex",
		"~": "tilde",
	};

	function nameOf(key: KeySpec): string | undefined {
		const m = t().virtualKeyboard;
		switch (key.kind) {
			case "shift":
				return m.shift;
			case "space":
				return m.space;
			case "enter":
				return m.enter;
			case "backspace":
				return m.backspace;
			case "clear":
				return m.clear;
			case "accent":
				return m[NAMES[key.char as string]];
			default:
				return undefined;
		}
	}

	function onpress(key: KeySpec) {
		const next = press(value, key, state, maxlength);
		value = next.value;
		state = next.state;
		onkey?.(
			key.kind === "char"
				? (key.char as string)
				: key.kind === "space"
					? " "
					: key.kind === "backspace"
						? "Backspace"
						: key.kind === "clear"
							? "Clear"
							: key.kind === "shift"
								? "Shift"
								: key.kind === "enter"
									? "Enter"
									: (key.char as string),
			value
		);
		if (key.kind === "enter") onenter?.(value);
	}

	const shown = (key: KeySpec) =>
		state.shift ? (key.char as string).toUpperCase() : (key.char as string);
</script>

<div
	{...rest}
	class="ca-vkb {className}"
	role="group"
	aria-label={label ?? (layout === "numeric" ? t().virtualKeyboard.keypad : t().virtualKeyboard.keyboard)}
	data-layout={layout}
	data-size={size}
	style:--ca-vkb-columns={spec.columns}
>
	{#each spec.rows as row, r (r)}
		<div class="ca-vkb__row">
			{#each row as key, k (k)}
				<!-- A key never takes focus from the field being typed into: mousedown would move it. -->
				<button
					type="button"
					class="ca-vkb__key"
					data-kind={key.kind}
					{disabled}
					style:--ca-vkb-span={key.span}
					aria-label={nameOf(key)}
					aria-pressed={key.kind === "shift"
						? state.shift
						: key.kind === "accent"
							? state.accent === key.char
							: undefined}
					onmousedown={(e) => e.preventDefault()}
					onclick={() => onpress(key)}
				>
					{#if key.kind === "shift"}
						<ArrowBigUp aria-hidden="true" />
					{:else if key.kind === "backspace"}
						<Delete aria-hidden="true" />
					{:else if key.kind === "enter"}
						<CornerDownLeft aria-hidden="true" />
					{:else if key.kind === "clear"}
						C
					{:else if key.kind === "char"}
						{shown(key)}
					{:else if key.kind === "accent"}
						{key.char}
					{/if}
				</button>
			{/each}
		</div>
	{/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	:global(.ca-vkb) {
		--ca-vkb-key: 56px;
		--ca-vkb-gap: var(--ca-space-2);
		display: grid;
		gap: var(--ca-vkb-gap);
		/* Two columns make a letter key, so the key height is the width a letter key must reach. */
		--ca-vkb-col: calc((var(--ca-vkb-key) - var(--ca-vkb-gap)) / 2);
		min-inline-size: min-content;
		font-family: var(--ca-font-sans);
	}
	:global(.ca-vkb[data-size="lg"]) { --ca-vkb-key: 72px; }
	:global(.ca-vkb[data-size="xl"]) { --ca-vkb-key: 96px; }
	:global(.ca-vkb[data-layout="numeric"]) {
		--ca-vkb-col: var(--ca-vkb-key);
		inline-size: min(100%, calc(var(--ca-vkb-key) * 4.5));
	}
	:global(.ca-vkb__row) {
		display: grid;
		grid-template-columns: repeat(var(--ca-vkb-columns), minmax(var(--ca-vkb-col), 1fr));
		gap: var(--ca-vkb-gap);
	}
	:global(.ca-vkb__key) {
		grid-column: span var(--ca-vkb-span, 1);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-block-size: var(--ca-vkb-key);
		min-inline-size: var(--ca-vkb-key);
		margin: 0;
		padding: 0;
		border: var(--ca-border-width) solid var(--ca-outline-control);
		border-radius: var(--ca-radius-control);
		background: var(--ca-surface-raised);
		color: var(--ca-text-primary);
		font: inherit;
		font-size: var(--ca-font-size-h4);
		font-weight: var(--ca-font-weight-medium);
		touch-action: manipulation;
		user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	:global(.ca-vkb__key svg) {
		inline-size: 1.25em;
		block-size: 1.25em;
	}
	:global(.ca-vkb__key:hover:not(:disabled, [aria-pressed="true"])) { background: var(--ca-action-hover); }
	:global(.ca-vkb__key:active:not(:disabled)) { background: var(--ca-action-selected); }
	:global(.ca-vkb__key[aria-pressed="true"]) {
		background: var(--ca-brand-fill);
		border-color: var(--ca-brand-fill);
		color: var(--ca-brand-contrast);
	}
	:global(.ca-vkb__key:disabled) {
		background: var(--ca-action-disabled-bg);
		border-color: var(--ca-outline-default);
		color: var(--ca-text-disabled);
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(.ca-vkb__key) {
			transition: background-color var(--ca-paint-fast) var(--ca-ease-standard);
		}
	}
	@media (forced-colors: active) {
		:global(.ca-vkb__key[aria-pressed="true"]) { forced-color-adjust: none; background: Highlight; color: HighlightText; }
	}
}
</style>
