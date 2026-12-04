<script lang="ts">
	import Button from "../Button/Button.svelte";
	import PolicyGate from "./PolicyGate.svelte";

	interface Props {
		policy?: string;
		action: () => unknown;
		onaccept?: () => void | Promise<void>;
	}
	let { policy = "# Terms\n\nBe kind.", action, onaccept = () => {} }: Props = $props();
	let outcome = $state("");
</script>

<PolicyGate {policy} {onaccept}>
	{#snippet children(guard)}
		<label>Draft <input /></label>
		<Button
			onclick={async () => {
				try {
					const out = await guard(action);
					outcome = out === undefined ? "cancelled" : `done ${out}`;
				} catch (e) {
					outcome = `failed ${(e as Error).message}`;
				}
			}}>Publish</Button
		>
	{/snippet}
</PolicyGate>
<p data-testid="outcome">{outcome}</p>
