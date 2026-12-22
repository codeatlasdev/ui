<script lang="ts">
	// The two ways in, side by side: one command to run, or one prompt for a coding agent. Both do the whole setup.
	import { Button, CopyButton, SegmentedControl } from "@codeatlasdev/ui";
	import { AGENT_PROMPT } from "../../data/agent-prompt";

	const RUN = { bun: "bunx", npm: "npx", pnpm: "pnpm dlx" };
	type Manager = keyof typeof RUN;
	let manager = $state<Manager>("bun");
	const command = $derived(`${RUN[manager]} @codeatlasdev/ui init --write`);
</script>

<div class="ha">
	<div class="ha__install">
		<div class="ha__head">
			<span id="ha-label">Add it to a SvelteKit or Astro app</span>
			<SegmentedControl aria-label="Package manager" size="sm" bind:value={manager} items={Object.keys(RUN).map((v) => ({ value: v, label: v }))} />
		</div>
		<div class="ha__line">
			<!-- It wraps between words only: a line that breaks inside `--write` reads as two flags. -->
			<code aria-labelledby="ha-label">{#each command.split(" ") as word, i (i)}<span>{word}</span>{" "}{/each}</code>
			<CopyButton value={command} label="" aria-label="Copy the command" variant="ghost" size="sm" />
		</div>
	</div>
	<div class="ha__actions">
		<Button size="lg" href="/docs/getting-started/installation/">Get started</Button>
		<CopyButton value={AGENT_PROMPT} label="Copy the prompt for your AI" variant="outlined" size="lg" toast="Prompt copied. Paste it into your coding agent." />
	</div>
	<p class="ha__note">The prompt runs the same setup and connects the docs to your agent. <a href="/prompt.txt">Read it first</a>.</p>
</div>

<style>
	.ha {
		display: grid;
		gap: var(--ca-space-4);
		min-inline-size: 0;
	}
	.ha__install {
		border-radius: var(--ca-radius-lg);
		background: var(--ca-surface-raised);
		border: var(--ca-border-width) solid var(--ca-outline-default);
		overflow: hidden;
	}
	.ha__head,
	.ha__line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-3);
		padding: var(--ca-space-2) var(--ca-space-2) var(--ca-space-2) var(--ca-space-4);
	}
	.ha__head {
		flex-wrap: wrap;
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.ha__line {
		border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
		background: var(--ca-surface-sunken);
	}
	.ha__line code {
		font-family: var(--ca-font-mono);
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-primary);
	}
	.ha__line span {
		white-space: nowrap;
	}
	.ha__actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-3);
	}
	.ha__note {
		margin: 0;
		font-size: var(--ca-font-size-body2);
		color: var(--ca-text-secondary);
	}
	.ha__note a {
		color: inherit;
		text-underline-offset: var(--ca-space-1);
	}
	@media (max-width: 599.98px) {
		.ha__actions > :global(*) {
			flex: 1 1 100%;
		}
	}
</style>
