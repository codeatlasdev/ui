<script lang="ts">
	// The app inside the frames of the home page: the library's shell around its six screen recipes, the same files the
	// docs show. The page around it picks the screen, the design style, the palette and the scheme (protocol.ts).
	import { AppShellLayout, ThemeIsland, type NavModule } from "@codeatlasdev/ui";
	import { ChartColumn, Handshake, Settings as Gear, SquareKanban } from "@lucide/svelte";
	import { onMount } from "svelte";
	import { isStageMessage } from "~/components/gallery/stage-protocol";
	import Board from "~/demos/layout/screen-recipes/Board.svelte";
	import Dashboard from "~/demos/layout/screen-recipes/Dashboard.svelte";
	import Form from "~/demos/layout/screen-recipes/Form.svelte";
	import List from "~/demos/layout/screen-recipes/List.svelte";
	import Record from "~/demos/layout/screen-recipes/Record.svelte";
	import Settings from "~/demos/layout/screen-recipes/Settings.svelte";
	import { readShowcase, SCREENS, send, SHOWCASE_START, showcaseMessage, type ShowcaseScreen } from "./protocol";

	const VIEWS = { dashboard: Dashboard, list: List, board: Board, record: Record, form: Form, settings: Settings };
	const modules: NavModule[] = [
		{ id: "month", label: "This month", icon: ChartColumn, basePath: "/month", items: [] },
		{ id: "deals", label: "Deals", icon: Handshake, basePath: "/deals", items: [] },
		{ id: "pipeline", label: "Pipeline", icon: SquareKanban, basePath: "/pipeline", items: [] },
		{ id: "settings", label: "Settings", icon: Gear, basePath: "/settings", items: [] },
	];

	let { materials }: { materials: { [look: string]: string } } = $props();
	let view = $state(SHOWCASE_START);
	/** Until someone touches the app, a wheel over it scrolls the page around it. */
	let idle = $state(true);
	const pathname = $derived(SCREENS.find((s) => s.id === view.screen)?.path ?? "/");
	const Current = $derived(VIEWS[view.screen]);

	function go(screen: ShowcaseScreen) {
		view = { ...view, screen };
		send(parent, { type: "ca-showcase:screen", screen });
	}
	const navigate = (path: string) => {
		const to = SCREENS.find((s) => s.path === `${path.replace(/\/$/, "")}/`);
		if (to) go(to.id);
	};
	/** The recipes link to places of a real app (`#deal`): here they open the closest screen. */
	function followHash(e: MouseEvent) {
		const href = (e.target as Element).closest?.("a[href^='#']")?.getAttribute("href");
		if (!href) return;
		e.preventDefault();
		go(href === "#deals" ? "list" : "record");
	}

	onMount(() => {
		view = readShowcase(location.search);
		const onMessage = (e: MessageEvent) => {
			const m = showcaseMessage(e);
			if (m?.type === "ca-showcase:state") view = m.stay ? { ...m.state, screen: view.screen } : m.state;
			// The gallery shows this app too, with its own message.
			else if (e.origin === location.origin && isStageMessage(e.data))
				view = { ...view, scheme: e.data.scheme, preset: e.data.preset ?? view.preset };
		};
		const wake = () => (idle = false);
		const rest = () => (idle = true);
		addEventListener("message", onMessage);
		addEventListener("pointerdown", wake);
		addEventListener("keydown", wake);
		document.documentElement.addEventListener("pointerleave", rest);
		if (parent !== window) send(parent, { type: "ca-showcase:ready" });
		return () => {
			removeEventListener("message", onMessage);
			removeEventListener("pointerdown", wake);
			removeEventListener("keydown", wake);
			document.documentElement.removeEventListener("pointerleave", rest);
		};
	});
	$effect(() => {
		const root = document.documentElement;
		root.dataset.look = view.look;
		root.dataset.style = materials[view.look];
	});
</script>

<ThemeIsland document scheme={view.scheme} preset={view.preset}>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="showcase" data-idle={idle ? "" : undefined} onclickcapture={followHash}>
		<AppShellLayout {modules} {pathname} onNavigate={navigate}>
			{#snippet brand()}<span class="showcase__brand" aria-hidden="true">N</span>{/snippet}
			{#key view.screen}<Current />{/key}
		</AppShellLayout>
	</div>
</ThemeIsland>

<style>
	.showcase__brand {
		display: grid;
		place-items: center;
		inline-size: var(--ca-space-7);
		block-size: var(--ca-space-7);
		border-radius: var(--ca-radius-md);
		background: var(--ca-brand-fill);
		color: var(--ca-brand-contrast);
		font-weight: var(--ca-font-weight-bold);
	}
	.showcase[data-idle] :global(.ca-shell .ca-shell__content) {
		overflow: hidden;
		overscroll-behavior: auto;
	}
</style>
