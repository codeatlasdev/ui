<script lang="ts">
	// The site's way out of a template screen: its code, install line, AI prompt and the other templates. It is not part
	// of the product shown, so it wears its own colours and none of the product's theme.
	import { bridgeOverlaysToHistory, Sheet } from "@codeatlasdev/ui";
	import { ArrowLeft } from "@lucide/svelte";
	import { onMount } from "svelte";
	import { tabSpot } from "./tab-spot.svelte";

	let { landing, install, prompt }: { landing: string; install: string; prompt: string } = $props();

	const KEY = "ca-template-bar";
	// The floating links of a wide screen: in the server's HTML, shown once they know where they fit. The phone's bar is
	// part of the page from the first paint, unless the layout's head script turned it off.
	let shown = $state(false);
	let said = $state("");

	let open = $state(false);
	let float = $state<HTMLDivElement>();
	const spot = tabSpot();

	onMount(() => {
		if (document.documentElement.dataset.tbar === "off") return;
		shown = true;
		// Back and the back gesture close the sheet instead of leaving the template.
		const unbridge = bridgeOverlaysToHistory();
		const unfollow = spot.follow(() => float, ".tbar");
		return () => {
			unbridge();
			unfollow();
		};
	});

	async function copy(text: string, what: string) {
		try {
			await navigator.clipboard.writeText(text);
			said = `${what} copied`;
		} catch {
			said = "Copy failed. Open the code page and copy it there.";
		}
	}
	function dismiss() {
		open = false;
		sessionStorage.setItem("ca-template-bar", "off");
		document.documentElement.dataset.tbar = "off";
		shown = false;
	}
</script>

<!-- The audit reads the product on this screen; these links are the site's. -->
<aside class="tbar" aria-label="About this template" data-ca-audit-ignore="gutter: the site's links, outside the product">
	<div class="tbar__strip">
		<a class="tbar__link" href={landing}><ArrowLeft size={16} aria-hidden="true" />Template page</a>
		<button type="button" class="tbar__link" aria-haspopup="dialog" onclick={() => (open = true)}>Get the code</button>
	</div>
	<div
		bind:this={float}
		class={["tbar__float", { "tbar__float--away": spot.hidden }]}
		style:top={spot.top === null ? undefined : `${spot.top}px`}
		hidden={!shown}
	>
		<a class="tbar__link" href={landing}><ArrowLeft size={16} aria-hidden="true" />Template page</a>
		<button type="button" class="tbar__link" aria-haspopup="dialog" onclick={() => (open = true)}>Get the code</button>
	</div>
	<Sheet bind:open title="CodeAtlas UI template">
		<div class="tbar__menu">
			<a href={`${landing}#code`}>See the code</a>
			<button type="button" onclick={() => copy(install, "Install command")}>Copy install command</button>
			<button type="button" onclick={() => copy(prompt, "AI prompt")}>Copy prompt for your AI</button>
			<a href="/templates/">All templates</a>
			<button type="button" onclick={dismiss}>Hide for this visit</button>
			<p class="tbar__said" role="status">{said}</p>
		</div>
	</Sheet>
</aside>

<style>
	.tbar {
		--tbar-paper: oklch(0.22 0.01 60);
		--tbar-ink: oklch(0.97 0.005 60);
		--tbar-edge: oklch(0.55 0.01 60);
		font-family: system-ui, sans-serif;
		font-size: var(--ca-font-size-body2);
		letter-spacing: normal;
		text-transform: none;
	}
	.tbar__link {
		display: inline-flex;
		align-items: center;
		gap: var(--ca-space-2);
		min-height: var(--ca-touch-target);
		padding: 0 var(--ca-space-4);
		border: 0;
		border-radius: var(--ca-radius-pill);
		background: none;
		color: inherit;
		font: inherit;
		font-weight: var(--ca-font-weight-medium);
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
	}
	/* A phone: a row of the page above the product, so nothing of the product is under it. */
	.tbar__strip {
		display: flex;
		justify-content: space-between;
		padding: env(safe-area-inset-top, 0px) var(--ca-safe-right) 0 var(--ca-safe-left);
		border-bottom: var(--ca-border-width) solid var(--tbar-edge);
		background: var(--tbar-paper);
		color: var(--tbar-ink);
	}
	:global(html[data-tbar="off"]) .tbar__strip,
	.tbar__float {
		display: none;
	}
	/* A wide screen has room to float the two in a corner. */
	@media (min-width: 900px) {
		.tbar__strip {
			display: none;
		}
		.tbar__float {
			position: fixed;
			z-index: var(--ca-z-sticky);
			top: calc(100% - var(--ca-touch-target) - var(--ca-space-5));
			right: calc(var(--ca-space-5) + var(--ca-safe-right));
			display: flex;
			border: var(--ca-border-width) solid var(--tbar-edge);
			border-radius: var(--ca-radius-pill);
			background: var(--tbar-paper);
			color: var(--tbar-ink);
			box-shadow: var(--ca-shadow-lg);
			transition: translate var(--ca-duration-fast) var(--ca-ease-standard);
		}
		.tbar__float[hidden] {
			display: none;
		}
		/* Out of the screen, and still there for the keyboard. */
		.tbar__float--away:not(:focus-within) {
			translate: 0 200%;
			opacity: 0;
			pointer-events: none;
		}
	}
	.tbar__menu {
		display: grid;
		padding-block-end: var(--ca-space-2);
	}
	.tbar__menu a,
	.tbar__menu button {
		display: flex;
		align-items: center;
		min-height: var(--ca-touch-target);
		padding-inline: var(--ca-space-3);
		border: 0;
		border-radius: var(--ca-radius-md);
		background: none;
		color: inherit;
		font: inherit;
		text-align: start;
		text-decoration: none;
		cursor: pointer;
	}
	.tbar__menu a:hover,
	.tbar__menu button:hover {
		background: var(--ca-action-hover);
	}
	.tbar__menu :focus-visible {
		outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
		outline-offset: calc(var(--ca-border-width-focus) * -1);
	}
	.tbar__link:focus-visible {
		outline: var(--ca-border-width-focus) solid var(--tbar-ink);
		outline-offset: calc(var(--ca-border-width-focus) * -1);
	}
	.tbar__said {
		margin: 0;
		padding: var(--ca-space-2) var(--ca-space-3);
		color: var(--ca-text-secondary);
		font-size: var(--ca-font-size-caption);
	}
	.tbar__said:empty {
		padding: 0;
	}
</style>
