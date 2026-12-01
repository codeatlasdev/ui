<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { notificationPrefs } from "../../i18n/groups/notificationPrefs.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import SegmentedControl from "../ToggleGroup/SegmentedControl.svelte";

	export interface Channel {
		id: string;
		label: string;
		/** A line under the label: "On this phone". */
		description?: string;
	}

	/**
	 * ChannelLevels: one row per channel with a segmented control for how much it may notify. The levels
	 * are `all`, `important` and `off` unless you pass your own.
	 *
	 *   <ChannelLevels {channels} bind:value onchange={(channel, level) => save(channel, level)} />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLUListElement>, "onchange" | "class"> {
		channels: Channel[];
		/** Level of each channel by id. Bindable. A channel not in it starts at the first level. */
		value?: Record<string, string>;
		/** Own levels; the labels are yours. */
		levels?: { value: string; label: string }[];
		onchange?: (channel: string, level: string) => void;
		class?: string;
	}

	let { channels, value = $bindable({}), levels, onchange, class: className = "", ...rest }: Props = $props();
	const t = useMessages(notificationPrefs);

	const items = $derived(
		levels ??
			(["all", "important", "off"] as const).map((v) => ({ value: v, label: t().notificationPrefs.levels[v] }))
	);

	function set(channel: string, level: string): void {
		value = { ...value, [channel]: level };
		onchange?.(channel, level);
	}
</script>

<ul {...rest} class="ca-channel-levels {className}">
	{#each channels as channel (channel.id)}
		<li class="ca-channel-levels__row">
			<span class="ca-channel-levels__text">
				<span class="ca-channel-levels__label">{channel.label}</span>
				{#if channel.description}<span class="ca-channel-levels__desc">{channel.description}</span>{/if}
			</span>
			<SegmentedControl
				aria-label={channel.label}
				{items}
				value={value[channel.id] ?? items[0]?.value}
				onchange={(level) => set(channel.id, level)}
			/>
		</li>
	{/each}
</ul>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-channel-levels {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ca-channel-levels__row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-2) var(--ca-space-4);
		padding-block: var(--ca-space-3);
		border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
	}
	.ca-channel-levels__row:first-child { border-block-start: 0; }
	.ca-channel-levels__text {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-1);
		min-inline-size: 0;
	}
	.ca-channel-levels__label {
		font-size: var(--ca-font-size-body2);
		font-weight: var(--ca-font-weight-medium);
		color: var(--ca-text-primary);
	}
	.ca-channel-levels__desc {
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
}
</style>
