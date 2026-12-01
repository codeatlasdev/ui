<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { presence } from "../../i18n/groups/presence.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import Avatar from "../Avatar/Avatar.svelte";
	import PresenceDot from "./PresenceDot.svelte";

	export interface PresencePerson {
		id: string;
		name: string;
		state: "online" | "idle" | "offline";
		/** Photo URL; the initials show without it. */
		src?: string;
		/** A second line: "Designer", "5 min ago". */
		detail?: string;
	}

	/**
	 * PresenceList: people with a presence dot and the state written out. The list keeps the order it is
	 * given and does not scroll by itself: put it in a Sheet or a sized box and that scrolls (the Sheet body
	 * keeps its own scroll, so 40 rows fit a phone).
	 *
	 *   <Sheet bind:open title="People"><PresenceList {people} /></Sheet>
	 */
	interface Props extends Omit<HTMLAttributes<HTMLUListElement>, "class" | "children"> {
		people: PresencePerson[];
		/** Accessible name of the list. Default "People". */
		label?: string;
		/** Shown when `people` is empty. Default from the active locale. */
		empty?: string;
		class?: string;
	}

	let { people, label, empty, class: className = "", ...rest }: Props = $props();
	const t = useMessages(presence);
</script>

{#if people.length}
	<ul {...rest} class="ca-presence-list {className}" aria-label={label ?? t().presence.people}>
		{#each people as person (person.id)}
			<li class="ca-presence-list__row">
				<span class="ca-presence-list__avatar">
					<Avatar src={person.src} alt={person.name} size="md" decorative loading="lazy" />
					<PresenceDot overlay decorative state={person.state} />
				</span>
				<span class="ca-presence-list__text">
					<span class="ca-presence-list__name">{person.name}</span>
					<span class="ca-presence-list__meta">
						<span class="ca-presence-list__state">{t().presence.state[person.state]}</span>
						{#if person.detail}<span class="ca-presence-list__detail">{person.detail}</span>{/if}
					</span>
				</span>
			</li>
		{/each}
	</ul>
{:else}
	<p class="ca-presence-list__empty">{empty ?? t().presence.empty}</p>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	:global(.ca-presence-list) {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	:global(.ca-presence-list__row) {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
		min-block-size: var(--ca-touch-target, 44px);
		padding-block: var(--ca-space-1);
	}
	:global(.ca-presence-list__avatar) {
		position: relative;
		display: inline-flex;
		flex-shrink: 0;
	}
	:global(.ca-presence-list__text) {
		display: flex;
		flex-direction: column;
		min-inline-size: 0;
	}
	:global(.ca-presence-list__name) {
		overflow: hidden;
		color: var(--ca-text-primary);
		font-weight: var(--ca-font-weight-semibold);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global(.ca-presence-list__meta) {
		display: flex;
		flex-wrap: wrap;
		gap: 0 var(--ca-space-2);
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-caption);
	}
	:global(.ca-presence-list__empty) {
		margin: 0;
		padding: var(--ca-space-4);
		color: var(--ca-text-secondary);
		text-align: center;
	}
}
</style>
