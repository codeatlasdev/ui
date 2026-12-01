<script lang="ts">
	import type { HTMLOlAttributes } from "svelte/elements";
	import { Check } from "@lucide/svelte";
	import { type Snippet, tick, untrack } from "svelte";
	import { checkoutSteps } from "../../i18n/groups/checkoutSteps.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import type { HeadingLevel } from "../../types.js";
	import Button from "../Button/Button.svelte";

	export interface CheckoutStepItem {
		id: string;
		title: string;
		/** What the finished step holds, one line: "ana@example.com", "Visa ending 4242". */
		summary?: string;
		/** The step is finished: closed, it shows `summary` and an Edit button. */
		done?: boolean;
	}

	/**
	 * CheckoutSteps: an accordion of steps for a checkout (identify, details, payment). One step is open at
	 * a time; a finished step is folded to its summary with an Edit button; opening a step (Edit, or your
	 * own Continue setting `open`) moves focus to its first field.
	 *
	 * Only the open step renders its body, so keep the values in your own state (a form object, a store),
	 * not in the fields of a closed step.
	 *
	 *   <CheckoutSteps {steps} bind:open>
	 *     {#snippet step(item)}<Fields {item} /><Button onclick={() => advance(item.id)}>Continue</Button>{/snippet}
	 *   </CheckoutSteps>
	 */
	interface Props extends Omit<HTMLOlAttributes, "autofocus" | "class"> {
		steps: CheckoutStepItem[];
		/** Id of the open step. Bindable; `undefined` closes every step. */
		open?: string;
		/** The body of the open step. */
		step: Snippet<[CheckoutStepItem, number]>;
		/** An Edit button was pressed; `open` already points at the step. */
		onedit?: (id: string) => void;
		/** Move focus to the first field when a step opens (not on first paint). Default true. */
		autofocus?: boolean;
		/** Heading level of the step titles. Default 3. */
		headingLevel?: HeadingLevel;
		class?: string;
	}

	let {
		steps,
		open = $bindable(),
		step,
		onedit,
		autofocus = true,
		headingLevel = 3,
		class: className = "",
		...rest
	}: Props = $props();
	const t = useMessages(checkoutSteps);

	let root = $state<HTMLElement>();
	// Plain variable on purpose: the effect below must depend on `open` only.
	let seen = untrack(() => open);

	const FIELD =
		'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"]';

	function focusFirst(): void {
		const body = root?.querySelector<HTMLElement>(".ca-checkout-steps__body");
		if (!body) return;
		const field = [...body.querySelectorAll<HTMLElement>(FIELD)].find((el) => el.checkVisibility());
		(field ?? body.parentElement?.querySelector<HTMLElement>(".ca-checkout-steps__title"))?.focus();
	}

	$effect(() => {
		const id = open;
		if (id === seen) return;
		seen = id;
		if (autofocus && id !== undefined) tick().then(focusFirst);
	});

	function edit(id: string): void {
		open = id;
		onedit?.(id);
	}
</script>

<ol {...rest} bind:this={root} class="ca-checkout-steps {className}">
	{#each steps as item, i (item.id)}
		{@const isOpen = open === item.id}
		<li
			class="ca-checkout-steps__step"
			data-open={isOpen ? "" : undefined}
			data-done={item.done ? "" : undefined}
			aria-current={isOpen ? "step" : undefined}
		>
			<div class="ca-checkout-steps__head">
				<span class="ca-checkout-steps__marker" aria-hidden="true">
					{#if item.done}<Check size={14} stroke-width={2.5} />{:else}{i + 1}{/if}
				</span>
				<svelte:element this={`h${headingLevel}`} class="ca-checkout-steps__title" tabindex="-1">
					{item.title}{#if item.done}<span class="ca-sr-only"> ({t().checkoutSteps.done})</span>{/if}
				</svelte:element>
				{#if item.done && !isOpen}
					<Button
						class="ca-checkout-steps__edit"
						variant="ghost"
						size="sm"
						aria-label={t().checkoutSteps.edit(item.title)}
						onclick={() => edit(item.id)}>{t().checkoutSteps.editLabel}</Button
					>
				{/if}
			</div>
			{#if isOpen}
				<div class="ca-checkout-steps__body">{@render step(item, i)}</div>
			{:else if item.done && item.summary}
				<p class="ca-checkout-steps__summary">{item.summary}</p>
			{/if}
		</li>
	{/each}
</ol>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-checkout-steps {
		--ca-checkout-marker: var(--ca-space-7);
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ca-checkout-steps__step {
		display: grid;
		gap: var(--ca-space-2);
		padding-block: var(--ca-space-4);
		border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
	}
	.ca-checkout-steps__step:first-child { border-block-start: 0; }
	.ca-checkout-steps__head {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
		min-block-size: var(--ca-checkout-marker);
	}
	.ca-checkout-steps__marker {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		inline-size: var(--ca-checkout-marker);
		block-size: var(--ca-checkout-marker);
		border: var(--ca-border-width) solid var(--ca-outline-default);
		border-radius: var(--ca-radius-pill);
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-caption);
		font-weight: var(--ca-font-weight-semibold);
		font-variant-numeric: tabular-nums;
	}
	.ca-checkout-steps__step[data-open] .ca-checkout-steps__marker {
		border-color: var(--ca-brand-fill);
		color: var(--ca-brand-fill);
	}
	.ca-checkout-steps__step[data-done] .ca-checkout-steps__marker {
		border-color: var(--ca-brand-fill);
		background: var(--ca-brand-fill);
		color: var(--ca-brand-contrast);
	}
	.ca-checkout-steps__title {
		flex: 1;
		min-inline-size: 0;
		margin: 0;
		font-size: var(--ca-font-size-body1);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-secondary);
	}
	.ca-checkout-steps__step[data-open] .ca-checkout-steps__title,
	.ca-checkout-steps__step[data-done] .ca-checkout-steps__title { color: var(--ca-text-primary); }
	.ca-checkout-steps__summary,
	.ca-checkout-steps__body {
		margin: 0;
		padding-inline-start: calc(var(--ca-checkout-marker) + var(--ca-space-3));
	}
	.ca-checkout-steps__summary {
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
		overflow-wrap: anywhere;
	}
	.ca-checkout-steps__body {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--ca-space-4);
	}
}
</style>
