<script lang="ts">
  import { Avatar, Card, ConversationItem, EmptyState, FeedList, MessageBubble, Screen } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { MessagesSquare } from '@lucide/svelte';

  type Thread = { id: string; name: string; time: string; unread?: number; messages: { mine?: boolean; time: string; text: string }[] };
  let selected = $state<string | null>(null);
  const threads = createResource<Thread[]>(async () => [
    { id: 'maria', name: 'Maria Souza', time: '14:32', unread: 2, messages: [
      { time: '14:20', text: 'Did the survey of the old kitchen come back?' },
      { mine: true, time: '14:28', text: 'It did. The north wall can come down.' },
      { time: '14:32', text: 'Great news! The report is attached, can you check page 4?' },
    ] },
    { id: 'joao', name: 'João Lima', time: '13:10', messages: [{ time: '13:10', text: 'Can we move the visit to Thursday?' }] },
    { id: 'priya', name: 'Priya Nair', time: '11:45', unread: 1, messages: [{ time: '11:45', text: 'Two windows came with the wrong glass. Photos attached.' }] },
    { id: 'tomas', name: 'Tomás Rocha', time: '09:02', messages: [{ time: '09:02', text: 'Concrete arrives at seven tomorrow.' }] },
    { id: 'ana', name: 'Ana Costa', time: 'Mon', messages: [{ mine: true, time: '16:02', text: 'The contract is ready for you.' }, { time: '17:40', text: 'Thanks, signed.' }] },
    { id: 'lena', name: 'Lena Fischer', time: 'Mon', messages: [{ time: '10:18', text: 'We chose the darker oak for the stairs.' }] },
  ]);
  const open = $derived(threads.data?.find((t) => t.id === selected));
  const m = {
    empty: 'No conversations yet', start: 'Messages from your clients show here.', list: 'Conversations',
    select: 'Select a conversation', waiting: 'Two clients are waiting for an answer.', contact: 'Contact', since: 'Customer since 2024.',
  };
</script>

<Screen kind="master-detail" resource={threads} entity={{ title: 'Inbox', icon: MessagesSquare, tone: 'cat-2' }} primary={{ id: 'compose', label: 'New message', run: () => {} }} bind:selected detailTitle={open?.name} masterLabel={m.list}>
  {#snippet empty()}<EmptyState scene="inbox" title={m.empty} description={m.start} />{/snippet}
  {#snippet master(all)}
    <FeedList items={all} getKey={(t) => t.id} label={m.list} selectable bind:selected frame={false} height="100%">
      {#snippet item(t)}
        <ConversationItem title={t.name} time={t.time} preview={t.messages.at(-1)?.text} unread={t.unread}>
          {#snippet avatar()}<Avatar alt={t.name} size="lg" decorative />{/snippet}
        </ConversationItem>
      {/snippet}
    </FeedList>
  {/snippet}
  {#snippet detail()}
    <div class="thread">
      {#each open?.messages ?? [] as m (m.time)}<MessageBubble direction={m.mine ? 'out' : 'in'} time={m.time}>{m.text}</MessageBubble>{/each}
    </div>
  {/snippet}
  {#snippet unselected()}<EmptyState scene="chat" title={m.select} description={m.waiting} />{/snippet}
  {#snippet aside()}<Card title={m.contact}><p>{m.since}</p></Card>{/snippet}
</Screen>

<style>
  .thread { display: grid; gap: var(--ca-space-2); padding: var(--ca-space-4); }
</style>
