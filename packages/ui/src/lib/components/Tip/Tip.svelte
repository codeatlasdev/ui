<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { Lightbulb, X } from "@lucide/svelte";
	import { onMount, type Snippet } from "svelte";
	import { onboarding } from "../../i18n/groups/onboarding.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import { storageGet, storageSet } from "../../utils/local-storage.js";
	import Button from "../Button/Button.svelte";

	/**
	 * Tip: a hint the user can dismiss for good. The dismissal is remembered in `localStorage` per `id` and
	 * per `userId`, so two accounts on one browser each see it once.
	 *
	 * It is drawn only after the page mounts: the server HTML and the first client paint carry nothing, so
	 * a Tip that was dismissed never appears and then vanishes, and the markup cannot differ between server
	 * and client.
	 *
	 *   <Tip id="export-overnight" userId={user.id} title="Exports">Large exports run overnight.</Tip>
	 */
	interface Props extends Omit<HTMLAttributes<HTMLElement>, "id" | "title" | "children" | "class" | "role"> {
		/** Names the tip in storage. Keep it stable. */
		id: string;
		/** The signed-in user, so the dismissal is per person. Without it the browser shares one. */
		userId?: string;
		title?: string;
		children?: Snippet;
		/** The user dismissed the tip. */
		ondismiss?: () => void;
		class?: string;
	}

	let { id, userId, title, children, ondismiss, class: className = "", ...rest }: Props = $props();
	const t = useMessages(onboarding);

	const key = $derived(`ca-tip:${userId ?? ""}:${id}`);
	let visible = $state(false);

	onMount(() => {
		visible = storageGet<boolean>(key, false) !== true;
	});

	function dismiss(): void {
		storageSet(key, true);
		visible = false;
		ondismiss?.();
	}
</script>

{#if visible}
	<aside {...rest} class="ca-tip {className}" role="note">
		<span class="ca-tip__icon" aria-hidden="true"><Lightbulb size={18} /></span>
		<div class="ca-tip__body">
			{#if title}<p class="ca-tip__title">{title}</p>{/if}
			<div class="ca-tip__content">{@render children?.()}</div>
		</div>
		<Button variant="ghost" size="sm" aria-label={t().onboarding.dismiss} onclick={dismiss}>
			{#snippet leading()}<X size={16} />{/snippet}
		</Button>
	</aside>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-tip {
		display: flex;
		align-items: flex-start;
		gap: var(--ca-space-3);
		padding: var(--ca-space-3) var(--ca-space-3) var(--ca-space-3) var(--ca-space-4);
		border: var(--ca-border-width) solid var(--ca-outline-subtle);
		border-radius: var(--ca-radius-md);
		background: var(--ca-surface-raised);
		color: var(--ca-text-primary);
	}
	.ca-tip__icon {
		flex-shrink: 0;
		display: inline-flex;
		padding-block-start: var(--ca-space-1);
		color: var(--ca-brand-fill);
	}
	.ca-tip__body {
		flex: 1;
		min-inline-size: 0;
		padding-block: var(--ca-space-1);
	}
	.ca-tip__title {
		margin: 0 0 var(--ca-space-1);
		font-size: var(--ca-font-size-body2);
		font-weight: var(--ca-font-weight-semibold);
	}
	.ca-tip__content {
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
		line-height: var(--ca-line-height-snug);
	}
}
</style>
