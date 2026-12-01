<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";
	import { notificationPrefs } from "../../i18n/groups/notificationPrefs.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import Badge from "../Badge/Badge.svelte";
	import Button from "../Button/Button.svelte";

	export interface Device {
		id: string;
		name: string;
		/** A second line: "Android, seen today". */
		detail?: string;
	}

	/**
	 * DeviceList: the devices that receive notifications. The current one is marked "This device" and has no
	 * Disable (a user cannot cut the branch they sit on); every other one has it.
	 *
	 *   <DeviceList {devices} current={thisDeviceId} ondisable={(d) => revoke(d.id)} />
	 */
	interface Props extends Omit<HTMLAttributes<HTMLElement>, "class" | "aria-label"> {
		devices: Device[];
		/** Id of the device the user is on. */
		current: string;
		ondisable: (device: Device) => void;
		/** Accessible name of the list. Default "Devices". */
		label?: string;
		/** Shown when there is none. Default from the locale. */
		empty?: string;
		class?: string;
	}

	let { devices, current, ondisable, label, empty, class: className = "", ...rest }: Props = $props();
	const t = useMessages(notificationPrefs);
</script>

{#if devices.length}
	<ul {...rest} class="ca-device-list {className}" aria-label={label ?? t().notificationPrefs.devices}>
		{#each devices as device (device.id)}
			<li class="ca-device-list__row">
				<span class="ca-device-list__text">
					<span class="ca-device-list__name">{device.name}</span>
					{#if device.detail}<span class="ca-device-list__detail">{device.detail}</span>{/if}
				</span>
				{#if device.id === current}
					<Badge tone="success" subtle>{t().notificationPrefs.thisDevice}</Badge>
				{:else}
					<Button
						variant="outlined"
						tone="danger"
						size="sm"
						aria-label={t().notificationPrefs.disableDevice(device.name)}
						onclick={() => ondisable(device)}>{t().notificationPrefs.disable}</Button
					>
				{/if}
			</li>
		{/each}
	</ul>
{:else}
	<p {...rest} class="ca-device-list__empty {className}">{empty ?? t().notificationPrefs.noDevices}</p>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
	.ca-device-list {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ca-device-list__row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-4);
		padding-block: var(--ca-space-3);
		border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
	}
	.ca-device-list__row:first-child { border-block-start: 0; }
	.ca-device-list__text {
		display: flex;
		flex-direction: column;
		gap: var(--ca-space-1);
		min-inline-size: 0;
	}
	.ca-device-list__name {
		font-size: var(--ca-font-size-body2);
		font-weight: var(--ca-font-weight-medium);
		color: var(--ca-text-primary);
	}
	.ca-device-list__detail,
	.ca-device-list__empty {
		margin: 0;
		font-size: var(--ca-font-size-caption);
		color: var(--ca-text-secondary);
	}
}
</style>
