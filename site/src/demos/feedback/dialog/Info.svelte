<script lang="ts">
  import { Dialog, Button } from '@codeatlasdev/ui';
  import { Info } from '@lucide/svelte';

  let open = $state(false);
</script>

<Button variant="outlined" onclick={() => (open = true)}>
  {#snippet leading()}<Info size={14} />{/snippet}
  View details
</Button>

<Dialog bind:open title="About this component">
  <p class="body">
    <strong>Dialog</strong> renders a native modal <code>&lt;dialog&gt;</code>. It traps focus
    (Tab cycles inside), closes on Escape and makes the page behind inert.
  </p>
  <p class="body">
    The overlay blurs the page while the panel uses a solid <code>--ca-surface-overlay</code>,
    so there is no double blur over the scrim.
  </p>
  {#snippet actions()}
    <Button variant="filled" onclick={() => (open = false)}>Got it</Button>
  {/snippet}
</Dialog>

<style>
  .body {
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
    line-height: var(--ca-line-height-prose);
    margin: 0 0 var(--ca-space-2-5);
  }
  .body:last-child { margin-bottom: 0; }
  .body strong { color: var(--ca-text-primary); }
  .body code {
    font-family: var(--ca-font-mono);
    font-size: 0.88em;
    color: var(--ca-brand-text);
    background: color-mix(in oklch, var(--ca-brand-main) 10%, transparent);
    padding: 1px var(--ca-space-1-5);
    border-radius: var(--ca-radius-xs);
  }
</style>
