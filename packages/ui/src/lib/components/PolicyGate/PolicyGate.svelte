<script lang="ts">
	import type { Snippet } from "svelte";
	import { scrollFocusable } from "../../actions/scroll-focusable.js";
	import { policyGate } from "../../i18n/groups/policyGate.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import { announce } from "../../utils/announce.js";
	import Button from "../Button/Button.svelte";
	import Dialog from "../Dialog/Dialog.svelte";
	import { type PolicyBlock, PolicyNotAcceptedError, outline, parsePolicy } from "./policy.js";

	/**
	 * PolicyGate: pauses an action the server refuses until a policy is accepted, then runs it again.
	 *
	 * Wrap the controls; `children` gets `guard(action)`. `guard` runs the action. When it throws a
	 * `PolicyNotAcceptedError` (or whatever `isPolicyError` says is one) a modal shows the policy; the page
	 * behind it stays mounted, so a draft is never lost. Accept calls `onaccept` (save the acceptance), and
	 * only when that succeeds runs the action again, exactly once. A second refusal is thrown to the caller,
	 * never looped. Decline or Escape closes it and `guard` resolves `undefined`. Any other error passes through.
	 *
	 *   <PolicyGate {policy} onaccept={saveAcceptance}>
	 *     {#snippet children(guard)}
	 *       <Button onclick={() => guard(() => publish(draft))}>Publish</Button>
	 *     {/snippet}
	 *   </PolicyGate>
	 */
	interface Props {
		/** The policy as plain text (see `parsePolicy`), or ready blocks. */
		policy: string | PolicyBlock[];
		/** Saves the acceptance. A rejection keeps the modal open with an error. */
		onaccept: () => void | Promise<void>;
		/** Tells a policy refusal from any other error. Default: `error instanceof PolicyNotAcceptedError`. */
		isPolicyError?: (error: unknown) => boolean;
		/** Modal title. Default from the active locale. */
		title?: string;
		children: Snippet<[guard: <T>(action: () => T | Promise<T>) => Promise<T | undefined>]>;
	}

	let {
		policy,
		onaccept,
		isPolicyError = (e) => e instanceof PolicyNotAcceptedError,
		title,
		children,
	}: Props = $props();

	const t = useMessages(policyGate);
	const blocks = $derived(outline(typeof policy === "string" ? parsePolicy(policy) : policy));

	let open = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	/** The action waiting for an answer, and how to settle the promise `guard` returned for it. */
	let waiting: { retry: () => Promise<unknown>; done: (r: { value?: unknown; error?: unknown }) => void } | null = null;

	async function guard<T>(action: () => T | Promise<T>): Promise<T | undefined> {
		try {
			return await action();
		} catch (error) {
			if (!isPolicyError(error)) throw error;
		}
		waiting?.done({ value: undefined });
		failed = false;
		return new Promise<T | undefined>((resolve, reject) => {
			waiting = {
				retry: async () => action(),
				done: (r) => ("error" in r ? reject(r.error) : resolve(r.value as T | undefined)),
			};
			open = true;
		});
	}

	async function accept() {
		const current = waiting;
		if (!current || busy) return;
		busy = true;
		failed = false;
		try {
			await onaccept();
		} catch {
			failed = true;
			busy = false;
			announce(t().policyGate.failed, "assertive");
			return;
		}
		waiting = null;
		open = false;
		busy = false;
		try {
			current.done({ value: await current.retry() });
		} catch (error) {
			current.done({ error });
		}
	}

	function decline() {
		waiting?.done({ value: undefined });
		waiting = null;
		open = false;
	}

	/** Escape, the close button and the backdrop. */
	function dismissed(next: boolean) {
		if (next || !waiting) return;
		waiting.done({ value: undefined });
		waiting = null;
	}
</script>

{@render children(guard)}

<Dialog bind:open title={title ?? t().policyGate.title} size="lg" onOpenChange={dismissed}>
	<div class="ca-policy__text" {@attach scrollFocusable()}>
		{#each blocks as block}
			{#if block.type === "heading"}
				<svelte:element this={`h${block.level}`} class="ca-policy__heading">{block.text}</svelte:element>
			{:else if block.type === "list"}
				<ul class="ca-policy__list">
					{#each block.items as item}<li>{item}</li>{/each}
				</ul>
			{:else}
				<p class="ca-policy__paragraph">{block.text}</p>
			{/if}
		{/each}
	</div>
	{#if failed}
		<p class="ca-policy__error">{t().policyGate.failed}</p>
	{/if}
	{#snippet actions()}
		<Button variant="outlined" disabled={busy} onclick={decline}>{t().policyGate.decline}</Button>
		<Button loading={busy} onclick={accept}>{t().policyGate.accept}</Button>
	{/snippet}
</Dialog>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	:global(.ca-policy__text) {
		max-block-size: calc(var(--ca-vh) * 0.5);
		overflow-y: auto;
		overscroll-behavior: contain;
		color: var(--ca-text-secondary);
		line-height: var(--ca-line-height-body);
	}
	:global(.ca-policy__heading) {
		margin: var(--ca-space-4) 0 var(--ca-space-1);
		color: var(--ca-text-primary);
		font-size: var(--ca-font-size-body1);
		font-weight: var(--ca-font-weight-semibold);
	}
	:global(.ca-policy__heading:first-child) { margin-block-start: 0; }
	:global(.ca-policy__paragraph) { margin: 0 0 var(--ca-space-3); }
	:global(.ca-policy__list) { margin: 0 0 var(--ca-space-3); padding-inline-start: var(--ca-space-5); }
	:global(.ca-policy__error) {
		margin: var(--ca-space-3) 0 0;
		color: var(--ca-semantic-error-fg, var(--ca-semantic-error));
		font-size: var(--ca-font-size-label);
	}
}
</style>
