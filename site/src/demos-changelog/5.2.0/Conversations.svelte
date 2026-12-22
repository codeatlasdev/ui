<script lang="ts">
  import { Avatar, ConversationItem, FeedList } from '@codeatlasdev/ui';

  type Chat = { id: string; name: string; time: string; preview: string; unread?: number; pinned?: boolean };
  const recent: Chat[] = [
    { id: 'maria', name: 'Maria Souza', time: '14:32', preview: 'The board approved the second floor plan.', unread: 2 },
    { id: 'site', name: 'Site team', time: '14:05', preview: 'Rui: concrete arrives at seven tomorrow', pinned: true },
    { id: 'joao', name: 'João Lima', time: '13:10', preview: 'Can we move the visit to Thursday?' },
    { id: 'ana', name: 'Ana Costa', time: '11:48', preview: 'Signed. Thank you for the quick reply!' },
    { id: 'bruno', name: 'Bruno Teixeira', time: '10:21', preview: 'Two windows came with the wrong glass.', unread: 5 },
    { id: 'helena', name: 'Helena Prado', time: '09:02', preview: 'Sending the colour samples today.' },
  ];
  const older: Chat[] = [
    { id: 'caio', name: 'Caio Martins', time: 'Mon', preview: 'Invoice 1042 is paid.' },
    { id: 'lia', name: 'Lia Ferraz', time: 'Mon', preview: 'The garden drawings are in the folder.' },
    { id: 'otto', name: 'Otto Braga', time: 'Sun', preview: 'Keys are with the doorman.' },
    { id: 'nina', name: 'Nina Rocha', time: 'Sat', preview: 'Loved the oak samples.' },
  ];

  let chats = $state(recent);
  let hasMore = $state(true);
  let loadingMore = $state(false);
  let selected = $state<string | number | null>('joao');

  function more() {
    loadingMore = true;
    setTimeout(() => {
      chats = [...chats, ...older];
      hasMore = loadingMore = false;
    }, 700);
  }
</script>

<div class="pane">
  <FeedList items={chats} getKey={(c) => c.id} label="Conversations" selectable bind:selected frame={false} height="100%" {hasMore} {loadingMore} onloadmore={more}>
    {#snippet item(c)}
      <ConversationItem title={c.name} time={c.time} preview={c.preview} unread={c.unread} pinned={c.pinned}>
        {#snippet avatar()}<Avatar alt={c.name} size="lg" decorative />{/snippet}
      </ConversationItem>
    {/snippet}
  </FeedList>
</div>

<style>
  .pane { inline-size: min(100%, 24rem); margin-inline: auto; block-size: 24rem; border: var(--ca-border-width) solid var(--ca-outline-subtle); border-radius: var(--ca-radius-lg); overflow: hidden; }
</style>
