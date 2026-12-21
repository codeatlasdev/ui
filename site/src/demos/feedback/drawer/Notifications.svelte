<script lang="ts">
  import { Drawer, Button, Stack } from '@codeatlasdev/ui';
  import { Bell } from '@lucide/svelte';

  let open = $state(false);
  const items = [
    { title: 'New user joined', body: 'Ana Lima joined the workspace.', time: '2m ago', unread: true },
    { title: 'Export complete', body: 'Your CSV export is ready to download.', time: '18m ago', unread: true },
    { title: 'Billing updated', body: 'Your plan was upgraded to Pro.', time: '1h ago', unread: false },
    { title: 'Comment on #design', body: 'Carlos replied to your comment.', time: '3h ago', unread: false },
  ];
</script>

<Button variant="ghost" onclick={() => (open = true)}>
  {#snippet leading()}<Bell size={14} />{/snippet}
  Notifications
</Button>

<Drawer bind:open title="Notifications" side="right" width="400px">
  <Stack gap="0">
    {#each items as n}
      <div class={['notif', { 'notif--unread': n.unread }]}>
        {#if n.unread}<span class="dot"></span>{/if}
        <div class="content">
          <p class="title">{n.title}</p>
          <p class="body">{n.body}</p>
        </div>
        <span class="time">{n.time}</span>
      </div>
    {/each}
  </Stack>
  {#snippet actions()}
    <Button variant="ghost" size="sm" onclick={() => (open = false)}>Mark all read</Button>
  {/snippet}
</Drawer>

<style>
  .notif {
    display: flex;
    align-items: flex-start;
    gap: var(--ca-space-2-5);
    padding: var(--ca-space-3-5) 0 var(--ca-space-3-5) var(--ca-space-4-5);
    border-bottom: 1px solid var(--ca-outline-subtle);
  }
  .notif:last-child { border-bottom: none; }
  .notif--unread { padding-left: 0; }
  .dot {
    --dot-width: 7px;
    --dot-height: 7px;
    width: var(--dot-width);
    height: var(--dot-height);
    border-radius: 50%;
    background: var(--ca-brand-main);
    flex-shrink: 0;
    margin-top: var(--ca-space-1-5);
  }
  .content { flex: 1; min-width: 0; }
  .title { font-size: var(--ca-font-size-body2); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); margin: 0 0 var(--ca-space-1); }
  .body { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); margin: 0; line-height: var(--ca-line-height-snug); }
  .time { font-size: var(--ca-font-size-micro); color: var(--ca-text-hint); flex-shrink: 0; margin-top: var(--ca-space-0-5); }
</style>
