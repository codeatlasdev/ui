<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { envBanner } from "../../i18n/groups/envBanner.js";
	import { useMessages } from "../../i18n/state.svelte.js";
	import EnvBanner from "./EnvBanner.svelte";

	/**
	 * TestAccountBanner: an EnvBanner for a session signed in with a test account, so nobody mistakes
	 * its data for a customer's. Same placement and rules; the label comes from the catalog.
	 *
	 *   {#if session.isTest}<TestAccountBanner />{/if}
	 */
	interface Props extends Omit<ComponentProps<typeof EnvBanner>, "label"> {
		/** Replaces "Test account". */
		label?: string;
	}

	let { label, tone = "warning", ...rest }: Props = $props();
	const t = useMessages(envBanner);
</script>

<EnvBanner {...rest} {tone} label={label ?? t().envBanner.testAccount} />
