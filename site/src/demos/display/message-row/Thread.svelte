<script lang="ts">
  import { EmojiButton, groupMessages, IconButton, MessageRow } from '@codeatlasdev/ui';
  import { CornerUpLeft } from '@lucide/svelte';

  const base = Date.UTC(2026, 10, 30, 13, 0);
  const min = (n: number) => base + n * 60_000;
  const messages = [
    { id: 1, by: 'Ana', at: min(0), text: 'Deploy is out, watching the dashboards.' },
    { id: 2, by: 'Ana', at: min(2), text: 'Error rate is flat.' },
    { id: 3, by: 'Bruno', at: min(5), text: 'Nice. Rolling the docs build next.', reactions: [{ emoji: '🎉', count: 2, mine: true }] },
    { id: 4, by: 'Bruno', at: min(30), text: 'Docs are live.', state: 'pending' as const },
    { id: 5, by: 'Caio', at: min(31), text: 'The changelog link is broken.', state: 'failed' as const },
  ];
  const rows = groupMessages(messages, { author: (m) => m.by, time: (m) => m.at });
  const clock = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' });
</script>

<div class="thread">
  {#each rows as { item: m, compact } (m.id)}
    <MessageRow
      author={m.by}
      time={clock.format(m.at)}
      {compact}
      reactions={m.reactions}
      state={m.state}
      onretry={() => {}}
    >
      {#snippet avatar()}<span class="avatar" aria-hidden="true">{m.by[0]}</span>{/snippet}
      {#snippet actions()}
        <IconButton aria-label="Reply" size="sm" variant="ghost" tone="neutral"><CornerUpLeft size={16} /></IconButton>
        <EmojiButton size="sm" onpick={() => {}} />
      {/snippet}
      {m.text}
    </MessageRow>
  {/each}
</div>

<style>
  .thread { max-inline-size: 36rem; padding-block-start: var(--ca-space-4); }
  .avatar { display: grid; place-items: center; inline-size: 2.25rem; block-size: 2.25rem; border-radius: var(--ca-radius-pill); background: var(--ca-brand-fill); color: var(--ca-brand-contrast); font-weight: var(--ca-font-weight-semibold); }
</style>
