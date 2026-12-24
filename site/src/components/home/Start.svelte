<script lang="ts">
	// The two ways in: one command, or one prompt. Both do the whole setup.
	import { Button, CopyButton } from "@codeatlasdev/ui";
	import { AGENT_PROMPT } from "../../data/agent-prompt";
	import PageThumb from "../gallery/PageThumb.svelte";

	const SHOWN = ["/templates/mesa/", "/templates/relay/", "/templates/auth/sign-in/"];
	const COMMAND = "bunx @codeatlasdev/ui init --write";
</script>

<section class="start" aria-labelledby="start-h">
	<!-- The three products come up one after the other as the box is scrolled to. -->
	<div class="start__shots">
		{#each SHOWN as route (route)}<div class="start__shot site-rise"><PageThumb {route} /></div>{/each}
	</div>
	<div class="start__say">
	<h2 id="start-h">Start in the project you have.</h2>
	<div class="start__cmd">
		<!-- It wraps between words only: a line that breaks inside `--write` reads as two flags. -->
		<code>{#each COMMAND.split(" ") as word, i (i)}<span>{word}</span>{" "}{/each}</code>
		<CopyButton value={COMMAND} label="" aria-label="Copy the command" size="lg" variant="ghost" />
	</div>
	<p>
		SvelteKit or Astro. It writes the theme, the error pages and a dark mode with no white flash. Free, MIT licence.
	</p>
	<div class="start__act">
		<Button size="lg" href="/docs/getting-started/installation/">Read the guide</Button>
		<CopyButton size="lg" variant="outlined" value={AGENT_PROMPT} label="Copy the prompt for your AI" toast="Prompt copied. Paste it into your coding agent." />
	</div>
	</div>
</section>

<style>
	.start {
		position: relative;
		overflow: clip;
		border-radius: calc(var(--ca-radius-xl) * 1.5);
		background: linear-gradient(165deg, color-mix(in oklab, var(--ca-brand-main) 16%, var(--ca-surface-sunken)), var(--ca-surface-sunken) 70%);
		color: var(--ca-text-primary);
	}
	/* Three products leave the edge of the box, one behind the other. */
	.start__shots {
		position: absolute;
		inset-block: 0;
		inset-inline: 54% 0;
	}
	.start__shot {
		--shot-w: clamp(30rem, 48vw, 44rem);
		position: absolute;
		overflow: clip;
		inline-size: var(--shot-w);
		aspect-ratio: 8 / 5;
		border-radius: var(--ca-radius-xl);
		box-shadow: var(--ca-shadow-xl);
	}
	.start__shot:nth-child(1) {
		inset: 8% auto auto 34%;
	}
	.start__shot:nth-child(2) {
		inset: 27% auto auto 17%;
	}
	.start__shot:nth-child(3) {
		inset: 46% auto auto 0;
	}
	.start__say {
		--start-h: clamp(30rem, 48vw, 44rem);
		--start-measure: min(34rem, 46%);
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: center;
		justify-items: start;
		gap: var(--ca-space-6);
		min-block-size: var(--start-h);
		max-inline-size: var(--start-measure);
		margin-inline-start: clamp(var(--ca-space-5), 5vw, var(--ca-space-20));
	}
	h2 {
		margin: 0;
		font-size: var(--ca-font-size-display-2);
		line-height: var(--ca-line-height-tight);
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	p {
		max-inline-size: var(--ca-measure);
		margin: 0;
		font-size: var(--ca-font-size-lg);
		text-wrap: pretty;
	}
	.start__cmd {
		display: flex;
		align-items: center;
		gap: var(--ca-space-3);
		max-inline-size: 100%;
		padding: var(--ca-space-2) var(--ca-space-2) var(--ca-space-2) var(--ca-space-6);
		border-radius: calc(var(--ca-radius-xl) * 1.5);
		background: var(--ca-surface-raised);
		font-size: var(--ca-font-size-body1);
	}
	.start__cmd code {
		min-inline-size: 0;
	}
	span {
		display: inline-block;
		max-inline-size: 100%;
		overflow-wrap: anywhere;
	}
	.start__act {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-3);
	}
	@media (max-width: 899.98px) {
		.start__shots {
			position: relative;
			inset: auto;
			/* The front picture ends here, above the headline. */
			overflow: clip;
			aspect-ratio: 2 / 1;
			margin-block-start: var(--ca-space-8);
		}
		.start__shot {
			--shot-w: 62%;
		}
		.start__shot:nth-child(1) {
			inset: 0 auto auto 44%;
		}
		.start__shot:nth-child(2) {
			inset: 22% auto auto 25%;
		}
		.start__shot:nth-child(3) {
			inset: 44% auto auto 5%;
		}
		.start__say {
			--start-measure: 100%;
			min-block-size: 0;
			margin: 0;
			padding: var(--ca-space-8) var(--ca-space-5);
		}
	}
	@media (max-width: 599.98px) {
		.start__shots {
			aspect-ratio: 5 / 4;
		}
		.start__shot {
			--shot-w: 78%;
		}
	}
</style>
