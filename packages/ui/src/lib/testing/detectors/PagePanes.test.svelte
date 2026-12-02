<script lang="ts">
	import { Home } from "@lucide/svelte";
	import AppSettings from "../../components/AppSettings/AppSettings.svelte";
	import AppShellLayout from "../../components/AppShell/AppShellLayout.svelte";
	import Button from "../../components/Button/Button.svelte";
	import Card from "../../components/Card/Card.svelte";
	import Drawer from "../../components/Drawer/Drawer.svelte";
	import MasterDetail from "../../components/MasterDetail/MasterDetail.svelte";
	import MobilePane from "../../components/MobilePane/MobilePane.svelte";
	import TextField from "../../components/TextField/TextField.svelte";

	// A screen of form cards inside the library's own scrolling panes (#1657): a card is a flex item of the pane
	// and must scroll with it, never shrink below its content when the text is larger. `which` mounts one pane.
	type Which = "app-settings" | "master-detail" | "mobile-pane" | "drawer";
	let { which }: { which: Which } = $props();
	const tabs = [
		{ value: "profile", label: "Perfil" },
		{ value: "lang", label: "Idioma" },
	];
	const modules = [
		{ id: "a", label: "Conta", icon: Home, basePath: "/", items: [{ id: "s", label: "Configurações", icon: Home, path: "/settings" }] },
	];
</script>

{#snippet cards()}
	<Card title="Perfil" headingLevel={2} gap="md">
		<TextField label="Nome" value="Ana Souza" required />
		<TextField label="E-mail" value="ana.souza@example.com" required />
		<Button>Salvar perfil</Button>
	</Card>
	<Card title="Foto" headingLevel={2} gap="md">
		<p>Nenhuma foto ainda.</p>
		<Button>Enviar foto</Button>
	</Card>
	<Card title="Segurança" headingLevel={2} gap="md">
		<TextField label="Senha atual" type="password" value="senha-atual" />
		<Button>Alterar senha</Button>
	</Card>
{/snippet}

{#if which === "app-settings"}
	<AppShellLayout {modules} pathname="/settings" onNavigate={() => {}}>
		<AppSettings title="Configurações" {tabs} defaultTab="profile">
			{#snippet children()}{@render cards()}{/snippet}
		</AppSettings>
	</AppShellLayout>
{:else if which === "master-detail"}
	<div style="height: 100vh">
		<MasterDetail selected="1" detailTitle="Cliente">
			{#snippet master()}<ul><li>Ana Souza</li></ul>{/snippet}
			{#snippet detail()}{@render cards()}{/snippet}
		</MasterDetail>
	</div>
{:else if which === "mobile-pane"}
	<MobilePane open title="Configurações">{@render cards()}</MobilePane>
{:else}
	<Drawer open title="Configurações">{@render cards()}</Drawer>
{/if}
