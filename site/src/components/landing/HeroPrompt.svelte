<script lang="ts">
  // The hero's one action: copy the prompt. The prompt itself is read on /prompt.txt and in the agents
  // chapter below, not as a wall of mono text beside the headline.
  import { CopyButton } from '@codeatlasdev/ui';
  import { AGENT_PROMPT } from '../../data/agent-prompt';
</script>

<div class="hp">
  <div class="hp__bar">
    <CopyButton value={AGENT_PROMPT} label="Copy prompt" variant="filled" size="lg" toast="Prompt copied. Paste it into your AI." class="hp__copy" />
    <a class="hp__link" href="/gallery/">Browse the gallery</a>
  </div>
  <p class="hp__note">
    It sets up the MCP server, the skills and a check after every edit. Read it first at
    <a href="/prompt.txt">/prompt.txt</a>.
  </p>
</div>

<style>
  .hp {
    display: grid;
    gap: var(--ca-space-3);
    min-inline-size: 0;
  }
  .hp__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ca-space-3) var(--ca-space-5);
  }
  /* The one loud control of the hero; full width on a phone. */
  .hp__bar :global(.hp__copy) {
    flex: 0 1 14rem;
  }
  .hp__link {
    color: var(--ca-text-primary);
    font-weight: var(--ca-font-weight-medium);
    text-decoration: underline;
    text-decoration-color: var(--ca-outline-strong);
    text-underline-offset: var(--ca-space-1);
    min-block-size: var(--ca-touch-target);
    display: inline-flex;
    align-items: center;
  }
  .hp__link:hover {
    text-decoration-color: currentColor;
  }
  .hp__note {
    margin: 0;
    max-inline-size: 30rem;
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
    text-wrap: pretty;
  }
  .hp__note a {
    color: inherit;
    text-underline-offset: var(--ca-space-1);
  }
  @media (max-width: 599.98px) {
    .hp__bar :global(.hp__copy) {
      flex: 1 1 100%;
    }
  }
</style>
