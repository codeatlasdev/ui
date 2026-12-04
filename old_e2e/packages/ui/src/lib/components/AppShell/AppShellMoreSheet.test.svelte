<script lang="ts">
	import { Bell, FileText, Home, Inbox, LifeBuoy, Settings, Users } from "@lucide/svelte";
	import AppShellLayout from "./AppShellLayout.svelte";
	import NavMoreSheet from "./NavMoreSheet.svelte";
	import MoreSheetProbe from "./MoreSheetProbe.test.svelte";
	import type { NavModule, NavMoreGroup } from "./types.js";

	interface Props {
		pathname?: string;
		onNavigate?: (path: string) => void;
		tabs?: string[];
		/** "sheet": NavMoreSheet; "probe": a custom component that prints what it receives. */
		sheet?: "sheet" | "probe";
		groups?: boolean;
	}
	let { pathname = "/painel", onNavigate, tabs, sheet = "sheet", groups = false }: Props = $props();

	const icons = [Home, FileText, Users, Inbox, Bell, Settings];
	const modules: NavModule[] = ["Painel", "Clientes", "Pedidos", "Avisos", "Metas", "Ajustes"].map(
		(label, i) => ({
			id: label.toLowerCase(),
			label,
			icon: icons[i],
			basePath: `/${label.toLowerCase()}`,
			items: [{ id: "a", label: "A", icon: Home, path: `/${label.toLowerCase()}/a` }],
		})
	);
	const rows: NavMoreGroup[] = [
		{
			title: "Painel",
			rows: [
				{ label: "Visão geral", href: "/painel", icon: Home },
				{ label: "Devoluções", href: "/devolucoes", icon: Inbox, tone: "warning", badge: 3, badgeLabel: "3 aguardando", badgeTone: "warning" },
				{ label: "Novidades", href: "/novidades", icon: Bell, badge: "Novo" },
			],
		},
		{
			title: "Vendas",
			rows: [],
			sections: [
				{
					title: "Funil",
					rows: [{ label: "Negócios", href: "/negocios", icon: FileText, description: "Etapas e valores" }],
				},
				{ title: "Ofertas", rows: [{ label: "Cupons", href: "/cupons", icon: Settings }] },
			],
		},
		{
			title: "Ajuda",
			rows: [
				{ label: "Documentação", href: "https://docs.example.com", icon: LifeBuoy, external: true },
				{ label: "Status", href: "https://status.example.com", icon: LifeBuoy, external: true },
			],
		},
	];
</script>

<AppShellLayout
	{modules}
	{pathname}
	{onNavigate}
	bottomNavTabs={tabs}
	bottomNavGroups={groups ? rows : undefined}
	moreSheet={sheet === "sheet" ? NavMoreSheet : MoreSheetProbe}
	persistPanel={false}
>
	<h1>Page</h1>
</AppShellLayout>
