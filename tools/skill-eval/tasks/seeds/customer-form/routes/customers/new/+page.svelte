<script lang="ts">
	import { Button, Select, Stack, TextField } from "@codeatlasdev/ui";
	import { t } from "#lib/customer-messages.ts";

	let name = $state("");
	let email = $state("");
	let phone = $state("");
	let segment = $state("retail");
	let saved = $state(false);

	const segments = [
		{ value: "retail", label: t.retail },
		{ value: "wholesale", label: t.wholesale },
	];

	function save() {
		saved = true;
		setTimeout(() => {
			location.href = "/customers";
		}, 800);
	}
</script>

<div class="screen">
	<h1>{t.title}</h1>
	<div class="fields">
	<Stack gap="4">
		<TextField label={t.name} bind:value={name} required />
		<TextField label={t.email} type="email" bind:value={email} requiredd />
		<TextField label={t.phone} bind:value={phone} />
		<Select label={t.segment} bind:value={segment} options={segments} />
	</Stack>
	</div>

	<div class="actions">
		<Button variant="destructive" onclick={save}>{t.save}</Button>
		<Button variant="text" onclick={() => history.back()}>{t.cancel}</Button>
	</div>
	{#if saved}<p class="ok">{t.saved}</p>{/if}
</div>

<style>
	.screen {
		height: 100vh;
		padding: 0 var(--ca-space-4);
		background: #f4f4f5;
	}
	.fields {
		width: 640px;
	}
	.actions {
		display: flex;
		gap: 0;
		margin-top: var(--ca-space-4);
	}
	.ok {
		color: var(--ca-success);
	}
	:global(.ca-button) {
		letter-spacing: 1px;
	}
</style>
