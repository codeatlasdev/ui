<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { onMount, untrack } from "svelte";
	import { virtualKeyboard } from "../../i18n/groups/virtualKeyboard.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import PinInput from "../PinInput/PinInput.svelte";
	import VirtualKeyboard from "../VirtualKeyboard/VirtualKeyboard.svelte";

	/**
	 * PinPad: a PIN entry that works with no physical keyboard. The cells are a `PinInput` (masked by
	 * default; the page never opens the system keyboard for it) and under them a numeric
	 * `VirtualKeyboard`. A physical keyboard still types into the cells, and `oncomplete` runs once,
	 * with the PIN, whichever way the last digit came.
	 *
	 *   <PinPad bind:value={pin} length={4} label="PIN" oncomplete={unlock} />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, "class"> {
		value?: string;
		length?: number;
		label?: string;
		description?: string;
		error?: string;
		disabled?: boolean;
		/** Show dots instead of digits. Default true. */
		mask?: boolean;
		/** Key height, see VirtualKeyboard. Default "lg". */
		size?: "md" | "lg" | "xl";
		oncomplete?: (value: string) => void;
		class?: string;
	}

	let {
		value = $bindable(""),
		length = 4,
		label,
		description,
		error,
		disabled = false,
		mask = true,
		size = "lg",
		oncomplete,
		class: className = "",
		...rest
	}: Props = $props();

	const t = useMessages(virtualKeyboard);
	let root = $state<HTMLElement>();

	// Focus the cells so a physical keyboard types straight away; inputmode="none" keeps the system one closed.
	onMount(() => root?.querySelector("input")?.focus({ preventScroll: true }));

	// One place for both ways in: a physical keyboard typing into the cells and the keys below.
	// A PIN that is already full on mount, or that is re-pressed while full, is not a new completion.
	let completed = untrack(() => value.length === length);
	$effect(() => {
		if (value.length !== length) completed = false;
		else if (!completed) {
			completed = true;
			untrack(() => oncomplete?.(value));
		}
	});
</script>

<div {...rest} bind:this={root} class="ca-pinpad {className}">
	<PinInput bind:value {length} {label} {description} {error} {disabled} {mask} inputmode="none" />
	<VirtualKeyboard
		layout="numeric"
		bind:value
		maxlength={length}
		{size}
		{disabled}
		label={t().virtualKeyboard.pinKeypad}
	/>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	:global(.ca-pinpad) {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		gap: var(--ca-space-4);
	}
}
</style>
