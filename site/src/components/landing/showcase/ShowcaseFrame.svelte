<script lang="ts">
	// The running app of the home page and its controls. One state drives every frame on the page (this one and the
	// phone further down), so a colour picked here shows there too.
	import { SegmentedControl, SwatchGroup, Switch, colorScheme, type BuiltinPresetId } from "@codeatlasdev/ui";
	import { onMount } from "svelte";
	import { LOOKS, SCREENS, send, SHOWCASE_START, showcaseMessage, showcaseUrl, type ShowcaseLook, type ShowcaseScreen } from "./protocol";

	const PRESETS = ["amber", "ocean", "violet", "emerald", "rose", "slate"] as const satisfies readonly BuiltinPresetId[];
	let view = $state(SHOWCASE_START);
	let src = $state<string>();
	let ready = $state(false);
	let frame = $state<HTMLIFrameElement>();

	const frames = () => document.querySelectorAll<HTMLIFrameElement>("iframe[data-showcase]");
	/** The tabs move this frame only; the look goes to every one. */
	const tell = (f: HTMLIFrameElement) =>
		send(f.contentWindow, { type: "ca-showcase:state", state: $state.snapshot(view), stay: f !== frame });
	function set(next: Partial<typeof view>) {
		view = { ...view, ...next };
		for (const f of frames()) tell(f);
	}

	onMount(() => {
		view = { ...view, scheme: colorScheme.isDark ? "dark" : "light" };
		const onMessage = (e: MessageEvent) => {
			const m = showcaseMessage(e);
			const from = [...frames()].find((f) => f.contentWindow === e.source);
			if (!m || !from) return;
			if (m.type === "ca-showcase:ready") {
				tell(from);
				if (from === frame) ready = true;
			}
			// Someone moved inside the app: the tabs follow, the other frames stay where they are.
			if (m.type === "ca-showcase:screen" && from === frame) view = { ...view, screen: m.screen };
		};
		addEventListener("message", onMessage);
		// The page's own content first; the app starts once the browser is free.
		const start = () => (src = showcaseUrl($state.snapshot(view)));
		const idle = "requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 300);
		return () => {
			removeEventListener("message", onMessage);
			if ("cancelIdleCallback" in window) cancelIdleCallback(idle as number);
			else clearTimeout(idle as ReturnType<typeof setTimeout>);
		};
	});
</script>

<div class="sf">
	<div class="sf__bar">
		<div class="sf__row">
			<SegmentedControl aria-label="Screen of the app" size="sm" value={view.screen} items={SCREENS.map((s) => ({ value: s.id, label: s.label }))} onchange={(v) => set({ screen: v as ShowcaseScreen })} />
		</div>
		<div class="sf__row" role="group" aria-label="Restyle the app">
			<SegmentedControl
				aria-label="Design style"
				size="sm"
				value={view.look}
				items={LOOKS.map((l) => ({ value: l.id, label: l.label }))}
				onchange={(v) => set({ look: v as ShowcaseLook, preset: LOOKS.find((l) => l.id === v)?.preset })}
			/>
			<SwatchGroup aria-label="Colour" size="sm" value={view.preset} items={PRESETS.map((p) => ({ value: p }))} onchange={(preset) => set({ preset })} />
			<Switch label="Dark" checked={view.scheme === "dark"} onchange={(on) => set({ scheme: on ? "dark" : "light" })} />
		</div>
	</div>
	<div class="sf__window" data-ready={ready ? "" : undefined} aria-busy={!ready}>
		{#if !ready}<p class="sf__wait">Starting the app…</p>{/if}
		<iframe bind:this={frame} data-showcase {src} title="A running app built from CodeAtlas UI screens"></iframe>
	</div>
</div>

<style>
	.sf {
		--sf-height: clamp(34rem, 74vh, 47rem);
		display: grid;
		gap: var(--ca-space-4);
		min-inline-size: 0;
	}
	.sf__bar {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--ca-space-3) var(--ca-space-6);
		min-inline-size: 0;
	}
	/* One line that scrolls sideways on a phone; the page never does. */
	.sf__row {
		max-inline-size: 100%;
		display: flex;
		align-items: center;
		gap: var(--ca-space-3) var(--ca-space-6);
		min-inline-size: 0;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.sf__row > :global(*) {
		flex: none;
	}
	.sf__window {
		display: grid;
		grid-template: 100% / 100%;
		block-size: var(--sf-height);
		border-radius: var(--ca-radius-xl);
		overflow: hidden;
		background: var(--ca-surface-sunken);
		border: var(--ca-border-width) solid var(--ca-outline-default);
		box-shadow: var(--ca-shadow-xl);
	}
	.sf__window > * {
		grid-area: 1 / 1;
	}
	.sf__wait {
		place-self: center;
		margin: 0;
		color: var(--ca-text-secondary);
	}
	.sf__window iframe {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		border: 0;
		opacity: 0;
		transition: opacity var(--ca-duration-slow) var(--ca-ease-standard);
	}
	.sf__window[data-ready] iframe {
		opacity: 1;
	}
</style>
