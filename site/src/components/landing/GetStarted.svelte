<script lang="ts">
	// The two ways to start, both in view: neither is behind a tab.
	import { Button, Card, CopyButton } from "@codeatlasdev/ui";
	import { AGENT_PROMPT } from "../../data/agent-prompt";

	const COMMAND = "bunx @codeatlasdev/ui init --write";
</script>

<div class="gs">
	<Card title="By hand" headingLevel={3}>
		<ol class="gs__steps">
			<li>
				<span>In a SvelteKit or Astro project, run</span>
				<span class="gs__cmd"><code>{COMMAND}</code><CopyButton value={COMMAND} label="Copy" variant="ghost" size="sm" /></span>
			</li>
			<li><span>Copy <a href="/docs/layout/screen-recipes/">a screen</a> into a route and change the data.</span></li>
			<li><span>Pick your colour in the <a href="/theme/">theme page</a> and paste the file it gives you.</span></li>
		</ol>
		<Button href="/docs/getting-started/installation/">Read the installation guide</Button>
	</Card>
	<Card title="With a coding agent" headingLevel={3}>
		<ol class="gs__steps">
			<li><span>Paste one prompt into Claude Code, Codex, Cursor or another agent.</span></li>
			<li><span>It runs the setup and gets the docs, the recipes and a check after each edit.</span></li>
			<li><span>It audits the running screen before it tells you it is done.</span></li>
		</ol>
		<div class="gs__row">
			<CopyButton value={AGENT_PROMPT} label="Copy the prompt" variant="filled" toast="Prompt copied. Paste it into your coding agent." />
			<Button variant="ghost" href="/docs/getting-started/agents/">What it sets up</Button>
		</div>
	</Card>
</div>

<style>
	.gs {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
		gap: var(--ca-space-6);
	}
	.gs__steps {
		display: grid;
		gap: var(--ca-space-4);
		margin: 0 0 var(--ca-space-6);
		padding-inline-start: var(--ca-space-5);
	}
	.gs__steps li {
		padding-inline-start: var(--ca-space-1);
	}
	.gs__steps a {
		color: var(--ca-brand-text);
	}
	.gs__cmd {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ca-space-2);
		margin-block-start: var(--ca-space-2);
		padding: var(--ca-space-1) var(--ca-space-1) var(--ca-space-1) var(--ca-space-3);
		border-radius: var(--ca-radius-md);
		background: var(--ca-surface-sunken);
	}
	.gs__cmd code {
		font-family: var(--ca-font-mono);
		font-size: var(--ca-font-size-body2);
		overflow-wrap: anywhere;
	}
	.gs__row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ca-space-2);
	}
</style>
