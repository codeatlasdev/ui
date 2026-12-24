<script lang="ts">
	import { linkUrl } from "../../utils/safe-url.js";
	import type { HTMLAttributes } from "svelte/elements";
	import { Check, X } from "@lucide/svelte";
	import { untrack } from "svelte";
	import { onboarding } from "../../i18n/groups/onboarding.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import { announce } from "../../utils/announce.js";
	import { uid } from "../../utils/index.js";
	import Button from "../Button/Button.svelte";
	import Progress from "../Progress/Progress.svelte";

	export interface ChecklistStep {
		id: string;
		title: string;
		description?: string;
		done?: boolean;
		/** Roles this step is for. Without it every role sees it. */
		roles?: string[];
		/** The step is a link: its title goes there. */
		href?: string;
		/** Label of the button that calls `onstep`. Default from the locale ("Start"). */
		actionLabel?: string;
	}

	/**
	 * OnboardingChecklist: first steps for a new user, "2 of 5", with the steps of their role only. You own
	 * the state: finish a step by setting its `done`, and the count and the bar follow at once. A role with
	 * no step gets no block at all (not an empty card).
	 *
	 *   <OnboardingChecklist {steps} role={user.role} onstep={(s) => run(s.id)} ondismiss={hide} />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLElement>, "role" | "title" | "class" | "aria-labelledby"> {
		steps: ChecklistStep[];
		/** The user's role; only the steps without `roles`, or whose `roles` include it, are shown. */
		role?: string;
		title?: string;
		/** A step without `href` was started (its button was pressed). */
		onstep?: (step: ChecklistStep) => void;
		/** Shows a Dismiss button. */
		ondismiss?: () => void;
		class?: string;
	}

	let { steps, role, title, onstep, ondismiss, class: className = "", ...rest }: Props = $props();
	const t = useMessages(onboarding);
	const titleId = uid("onb");

	const shown = $derived(steps.filter((s) => !s.roles || (role !== undefined && s.roles.includes(role))));
	const done = $derived(shown.filter((s) => s.done).length);

	// Plain variable: the effect depends on the count only. The first value is not announced.
	let announced = untrack(() => done);
	$effect(() => {
		const n = done;
		if (n === announced) return;
		announced = n;
		announce(n === shown.length ? t().onboarding.allDone : t().onboarding.progress(n, shown.length));
	});
</script>

{#if shown.length}
	<section {...rest} class="ca-onboarding {className}" aria-labelledby={titleId}>
		<header class="ca-onboarding__head">
			<h3 class="ca-onboarding__title" id={titleId}>{title ?? t().onboarding.title}</h3>
			<span class="ca-onboarding__count">{t().onboarding.progress(done, shown.length)}</span>
			{#if ondismiss}
				<Button variant="ghost" size="sm" aria-label={t().onboarding.dismiss} onclick={ondismiss}>
					{#snippet leading()}<X size={16} />{/snippet}
				</Button>
			{/if}
		</header>
		<Progress value={done} max={shown.length} size="sm" label={t().onboarding.progressLabel} />
		<ul class="ca-onboarding__list">
			{#each shown as step (step.id)}
				<li class="ca-onboarding__step" data-done={step.done ? "" : undefined}>
					<span class="ca-onboarding__marker" aria-hidden="true">
						{#if step.done}<Check size={14} stroke-width={2.5} />{/if}
					</span>
					<span class="ca-onboarding__text">
						{#if step.href && !step.done}
							<a class="ca-onboarding__name" href={linkUrl(step.href, 'OnboardingChecklist')}>{step.title}</a>
						{:else}
							<span class="ca-onboarding__name">{step.title}</span>
						{/if}
						{#if step.done}<span class="ca-sr-only"> ({t().onboarding.done})</span>{/if}
						{#if step.description}<span class="ca-onboarding__desc">{step.description}</span>{/if}
					</span>
					{#if !step.done && !step.href && onstep}
						<Button variant="outlined" size="sm" onclick={() => onstep(step)}>
							{step.actionLabel ?? t().onboarding.start}
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-onboarding {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-3);
		padding: var(--ca-space-4);
		border: var(--ca-border-width) solid var(--ca-outline-subtle);
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-raised);
	}
	.ca-onboarding__head {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
	}
	.ca-onboarding__title {
		flex: 1;
		min-inline-size: 0;
		margin: 0;
		font-size: var(--ca-font-size-body1);
		font-weight: var(--ca-font-weight-semibold);
		color: var(--ca-text-primary);
	}
	.ca-onboarding__count {
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.ca-onboarding__list {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ca-onboarding__step {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
		padding-block: var(--ca-space-2);
		min-block-size: var(--ca-touch-target);
	}
	.ca-onboarding__marker {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		inline-size: var(--ca-space-5);
		block-size: var(--ca-space-5);
		border: var(--ca-border-width) solid var(--ca-outline-default);
		border-radius: var(--ca-radius-pill);
	}
	.ca-onboarding__step[data-done] .ca-onboarding__marker {
		border-color: var(--ca-brand-fill);
		background: var(--ca-brand-fill);
		color: var(--ca-brand-contrast);
	}
	.ca-onboarding__text {
		flex: 1;
		min-inline-size: 0;
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-1);
	}
	.ca-onboarding__name {
		font-size: var(--ca-font-size-body2);
		font-weight: var(--ca-font-weight-medium);
		color: var(--ca-text-primary);
	}
	.ca-onboarding__step[data-done] .ca-onboarding__name { color: var(--ca-text-secondary); }
	.ca-onboarding__desc {
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
}
</style>
