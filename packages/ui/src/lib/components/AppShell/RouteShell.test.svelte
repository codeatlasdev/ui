<script lang="ts">
	import { FileText, Users } from "@lucide/svelte";
	import { defineRoutes } from "../../utils/routes.js";
	import { createTabMemory } from "../../utils/tab-memory.js";
	import AppShellLayout from "./AppShellLayout.svelte";
	import RouteHeader from "./RouteHeader.svelte";
	import type { NavModule } from "./types.js";

	interface Props {
		start?: string;
		backLabel?: string;
		/** A pushed screen hides the bottom bar (`bottomNav={!routes.showsBack(pathname)}`). */
		pushed?: boolean;
	}
	let { start = "/propostas", backLabel, pushed = false }: Props = $props();

	let proposals = $state("Propostas");
	let allowed = $state(true);
	let backs = $state(0);
	// svelte-ignore state_referenced_locally
	let pathname = $state(start);

	const routes = defineRoutes({
		"/propostas": {
			title: () => proposals,
			tab: true,
			create: { label: "Nova proposta", href: "/propostas/nova", can: () => allowed },
		},
		"/propostas/nova": { title: "Nova proposta", parent: "/propostas" },
		"/propostas/:id": { title: (p) => `Proposta ${p.id}`, parent: "/propostas" },
		"/clientes": { title: "Clientes", tab: true },
	});
	const modules: NavModule[] = [
		{ id: "p", label: "Propostas", icon: FileText, basePath: "/propostas", items: [{ id: "p", label: "Propostas", icon: FileText, path: "/propostas" }] },
		{ id: "c", label: "Clientes", icon: Users, basePath: "/clientes", items: [{ id: "c", label: "Clientes", icon: Users, path: "/clientes" }] },
	];
	const tabs = createTabMemory({ roots: routes });

	export const go = (path: string) => {
		pathname = path;
	};
	export const rename = (title: string) => {
		proposals = title;
	};
	export const allow = (v: boolean) => (allowed = v);
	export const backCount = () => backs;
	export const navigate = tabs.navigate(go, () => pathname);
</script>

{#snippet brand()}<span data-testid="brand">AC</span>{/snippet}
{#snippet photo()}<span data-testid="photo">P</span>{/snippet}
{#snippet header()}
	<RouteHeader {routes} {backLabel} onBack={() => backs++} leading={brand} media={pathname === "/propostas/12" ? photo : undefined} />
{/snippet}

<AppShellLayout {modules} {pathname} onNavigate={navigate} {brand} mobileHeader={header} bottomNav={!pushed || !routes.showsBack(pathname)} persistPanel={false} skipLink={false}>
	<div class="ca-page-shell" data-testid="page" style="min-height: {pathname.startsWith('/propostas') ? 3000 : 0}px"><a href="/propostas">{pathname}</a></div>
</AppShellLayout>
