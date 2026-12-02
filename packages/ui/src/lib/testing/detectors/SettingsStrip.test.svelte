<script lang="ts">
	import AppSettings from "../../components/AppSettings/AppSettings.svelte";

	// A settings screen with six tabs of long pt-BR labels (#1642): below 900 px the tablist is a horizontal
	// scroll strip, so the last tabs lie past the screen edge until it is scrolled. `overflow` replaces the
	// strip's own `overflow-x` (the mutation: the same strip, not scrollable).
	let { overflow = "" }: { overflow?: string } = $props();
	const tabs = [
		{ value: "geral", label: "Configurações gerais" },
		{ value: "membros", label: "Membros da equipe", badge: 4 },
		{ value: "cobranca", label: "Plano e cobrança" },
		{ value: "integracoes", label: "Integrações e webhooks" },
		{ value: "seguranca", label: "Segurança e acesso" },
		{ value: "perigo", label: "Excluir conta", danger: true },
	];
</script>

<main>
	<AppSettings title="Configurações" {tabs}>
		{#snippet children(tab)}<p>Conteúdo: {tab}</p>{/snippet}
	</AppSettings>
</main>

{#if overflow}
	<svelte:element this={"style"}>{`.ca-app-settings__nav{overflow-x:${overflow} !important}`}</svelte:element>
{/if}
