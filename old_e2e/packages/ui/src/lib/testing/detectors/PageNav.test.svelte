<script lang="ts">
	import { FileText, Home, Settings, Users } from "@lucide/svelte";
	import AppSettings from "../../components/AppSettings/AppSettings.svelte";
	import AppShellLayout from "../../components/AppShell/AppShellLayout.svelte";
	import type { NavModule } from "../../components/AppShell/types.js";
	import Breadcrumb from "../../components/Breadcrumb/Breadcrumb.svelte";
	import NavigationMenu from "../../components/NavigationMenu/NavigationMenu.svelte";
	import NavigationMenuItem from "../../components/NavigationMenu/NavigationMenuItem.svelte";
	import NavigationMenuLink from "../../components/NavigationMenu/NavigationMenuLink.svelte";
	import Pagination from "../../components/Pagination/Pagination.svelte";
	import Stepper from "../../components/Stepper/Stepper.svelte";
	import Tabs from "../../components/Tabs/Tabs.svelte";
	import TabsContent from "../../components/Tabs/TabsContent.svelte";
	import TabsList from "../../components/Tabs/TabsList.svelte";
	import TabsTrigger from "../../components/Tabs/TabsTrigger.svelte";
	import SegmentedControl from "../../components/ToggleGroup/SegmentedControl.svelte";
	import ToggleGroup from "../../components/ToggleGroup/ToggleGroup.svelte";

	// The navigation components with long, realistic labels (#1643): what the text-zoom and text-spacing
	// detectors judge of the library's own defaults. `which` mounts one component per run.
	type Which =
		| "app-settings"
		| "shell"
		| "shell-rail-labels"
		| "tabs"
		| "navigation-menu"
		| "breadcrumb"
		| "pagination"
		| "stepper"
		| "segmented"
		| "toggle-group";
	let { which }: { which: Which } = $props();

	const long = "Idioma e fuso horário do workspace";
	const tabs = [
		{ value: "general", label: "Informações gerais", icon: Settings },
		{ value: "language", label: long },
		{ value: "members", label: "Language and time zone", badge: 4 },
		{ value: "danger", label: "Excluir workspace e todos os dados", danger: true },
	];
	const modules: NavModule[] = [
		{
			id: "app",
			label: "Atendimento ao cliente",
			shortLabel: "Atendimento",
			icon: Home,
			basePath: "/app",
			items: [
				{ id: "dash", label: "Painel de indicadores do trimestre", icon: Home, path: "/app/dashboard" },
				{ id: "docs", label: "Documentos compartilhados com a equipe", icon: FileText, path: "/app/docs", badge: 3 },
				{ id: "usr", label: "Usuários e permissões de acesso", icon: Users, path: "/app/users", count: 128 },
			],
		},
		{
			id: "cfg",
			label: "Configurações gerais da conta",
			shortLabel: "Configurações",
			icon: Settings,
			basePath: "/cfg",
			items: [{ id: "lang", label: long, icon: Settings, path: "/cfg/lang" }],
		},
	];
	const five: NavModule[] = [
		...modules,
		...["Relatórios gerenciais", "Faturamento e cobrança", "Integrações externas"].map((label, i) => ({
			id: `m${i}`,
			label,
			shortLabel: label.split(" ")[0],
			icon: FileText,
			basePath: `/m${i}`,
			items: [{ id: `i${i}`, label: `${label} do período`, icon: FileText, path: `/m${i}/a` }],
		})),
	];
	let tab = $state("language");
	let seg = $state("b");
	let tog = $state("a");
	const options = [
		{ value: "a", label: "Atendimento prioritário" },
		{ value: "b", label: "Sem desconto (só indicação)" },
		{ value: "c", label: "Isenção total do plano" },
	];
</script>

{#if which === "app-settings"}
	<AppSettings title="Configurações" {tabs} defaultTab="language">
		{#snippet children(t)}<p>Conteúdo: {t}</p>{/snippet}
	</AppSettings>
{:else if which === "shell" || which === "shell-rail-labels"}
	<AppShellLayout modules={five} pathname="/app/dashboard" onNavigate={() => {}} railLabels={which === "shell-rail-labels"}>
		<main><h1>Página</h1></main>
	</AppShellLayout>
{:else}
	<main style="padding: 16px; display: grid; gap: 16px">
		{#if which === "tabs"}
			<Tabs bind:value={tab}>
				<TabsList>
					{#each tabs as t (t.value)}<TabsTrigger value={t.value}>{t.label}</TabsTrigger>{/each}
				</TabsList>
				<TabsContent value="language">Conteúdo</TabsContent>
			</Tabs>
		{:else if which === "navigation-menu"}
			<NavigationMenu aria-label="Principal">
				<NavigationMenuItem label="Produtos e soluções para empresas">
					<NavigationMenuLink href="#a" description="Painéis e relatórios consolidados do trimestre">Análise de dados e relatórios</NavigationMenuLink>
				</NavigationMenuItem>
				<NavigationMenuLink href="#p" current>Planos e preços para equipes grandes</NavigationMenuLink>
				<NavigationMenuLink href="#c">Central de ajuda e suporte técnico</NavigationMenuLink>
			</NavigationMenu>
		{:else if which === "breadcrumb"}
			<Breadcrumb
				items={[
					{ label: "Início", href: "#" },
					{ label: "Configurações gerais da organização", href: "#a" },
					{ label: "Integrações com sistemas de pagamento", href: "#b" },
					{ label: "Conciliação bancária automática do trimestre" },
				]}
			/>
		{:else if which === "pagination"}
			<Pagination count={5000} perPage={10} page={37} siblingCount={2} />
		{:else if which === "stepper"}
			{#each ["horizontal", "vertical", "auto", "compact"] as const as o (o)}
				<Stepper
					orientation={o}
					current={1}
					steps={[
						{ label: "Dados da empresa", description: "Razão social e CNPJ do responsável legal" },
						{ label: "Configuração de pagamento", description: "Conta bancária para recebimento" },
						{ label: "Revisão e confirmação final", description: "Confira tudo antes de publicar" },
					]}
				/>
			{/each}
		{:else if which === "segmented"}
			{#each ["auto", "equal", "content"] as const as s (s)}
				<SegmentedControl aria-label="Desconto" fullWidth sizing={s} bind:value={seg} items={options} />
			{/each}
		{:else if which === "toggle-group"}
			<ToggleGroup type="single" bind:value={tog} items={options} />
		{/if}
	</main>
{/if}
