<script lang="ts">
  import { AlertDialog, Button, Card, Flex, Stack } from '@codeatlasdev/ui';
  import { Trash2, LogOut } from '@lucide/svelte';

  let signOutOpen = $state(false);
  let deleteOpen = $state(false);
  let log = $state<string[]>([]);
  const push = (m: string) => (log = [m, ...log].slice(0, 4));
</script>

<div class="account">
  <Card title="Harbour Cycles" headingLevel={3}>
    <Stack gap="4">
    <p>Signed in as priya@harbourcycles.shop. 3 projects, 214 customers.</p>
    <Flex gap="2" wrap>
      <Button variant="outlined" onclick={() => (signOutOpen = true)}>
        {#snippet leading()}<LogOut size={14} />{/snippet}
        Sign out
      </Button>
      <Button variant="destructive" onclick={() => (deleteOpen = true)}>
        {#snippet leading()}<Trash2 size={14} />{/snippet}
        Delete project
      </Button>
    </Flex>
    </Stack>
  </Card>
</div>

<AlertDialog
  bind:open={signOutOpen}
  title="Sign out?"
  description="You will need to sign in again to access your workspace."
  confirmLabel="Sign out"
  onconfirm={() => { push('Signed out'); }}
  oncancel={() => push('Sign out cancelled')}
/>

<AlertDialog
  bind:open={deleteOpen}
  title="Delete this project?"
  description="This action cannot be undone. All data will be permanently removed."
  confirmLabel="Delete"
  destructive
  onconfirm={() => { push('Project deleted'); }}
/>

{#if log.length}
  <ul class="log" aria-live="polite">
    {#each log as entry, i (i + entry)}<li>{entry}</li>{/each}
  </ul>
{/if}

<style>
  .account { max-inline-size: 28rem; margin-inline: auto; }
  .account p { margin: 0; }
  .log {
    flex-basis: 100%;
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--ca-space-1);
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
  }
</style>
