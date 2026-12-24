<script lang="ts">
  import { MobilePane, Button, Card, IconButton, TextField } from '@codeatlasdev/ui';
  import { MoreVertical } from '@lucide/svelte';

  let open = $state(false);
  const messages = ['Hi!', 'How are you?', 'The report is attached.', 'Can you review it today?', 'Deal, thanks.'];
</script>

<div class="inbox">
  <Card title="Maria Souza" headingLevel={3}>
    <p>Deal, thanks.</p>
    <Button variant="filled" onclick={() => (open = true)}>Open conversation</Button>
  </Card>
</div>

<MobilePane bind:open title="Maria Souza">
  {#snippet actions()}
    <IconButton variant="ghost" aria-label="More options"><MoreVertical size={20} aria-hidden="true" /></IconButton>
  {/snippet}
  <ul class="msgs">
    {#each messages as m}<li>{m}</li>{/each}
  </ul>
  <div class="composer"><TextField label="Message" placeholder="Write something…" /></div>
</MobilePane>

<style>
  .inbox { max-inline-size: 24rem; margin-inline: auto; }
  .msgs { list-style: none; margin: 0; padding: var(--ca-space-4); display: flex; flex-direction: column; gap: var(--ca-space-2); flex: 1; }
  .msgs li { align-self: flex-start; padding: var(--ca-space-2) var(--ca-space-3); border-radius: var(--ca-radius-lg); background: var(--ca-surface-raised); }
  .composer { padding: var(--ca-space-3) var(--ca-space-4); }
</style>
