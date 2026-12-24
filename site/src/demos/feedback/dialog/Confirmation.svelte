<script lang="ts">
  import { Dialog, Button, Card } from '@codeatlasdev/ui';
  import { Trash2 } from '@lucide/svelte';

  let open = $state(false);
  let confirmed = $state(false);
</script>

<div class="record">
  <Card title="Spring tune-up offer" headingLevel={3}>
    <p>Draft email to 214 customers, edited yesterday.</p>
    <Button variant="destructive" onclick={() => ((confirmed = false), (open = true))}>
      {#snippet leading()}<Trash2 size={14} />{/snippet}
      Delete draft
    </Button>
  </Card>
</div>

<Dialog
  bind:open
  title="Delete this draft?"
  description="This action cannot be undone. The draft will be removed for everyone at the shop."
  size="sm"
>
  {#snippet actions()}
    <Button variant="ghost" onclick={() => (open = false)}>Cancel</Button>
    <Button variant="destructive" onclick={() => { confirmed = true; open = false; }}>Delete</Button>
  {/snippet}
</Dialog>

{#if confirmed}<p class="feedback" aria-live="polite">Draft deleted.</p>{/if}

<style>
  .record { max-inline-size: 28rem; margin-inline: auto; }
  .feedback { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-semantic-error); font-style: italic; }
</style>
