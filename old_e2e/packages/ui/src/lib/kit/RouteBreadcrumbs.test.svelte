<script lang="ts">
	import Breadcrumb from "../components/Breadcrumb/Breadcrumb.svelte";
	import { defineRoutes } from "../utils/routes.js";
	import { useBreadcrumbs } from "./use-breadcrumbs.svelte.js";

	let proposals = $state("Propostas");
	const routes = defineRoutes({
		"/propostas": { title: () => proposals, tab: true },
		"/propostas/:id": { title: (p) => `Proposta ${p.id}`, parent: "/propostas" },
		"/propostas/:id/itens": { title: "Itens", parent: "/propostas/:id" },
	});
	const crumbs = useBreadcrumbs(routes);
	export const rename = (t: string) => (proposals = t);
</script>

<Breadcrumb items={$crumbs} />
