<script lang="ts">
  import ChatThreadList from '../../../components/Chat/ChatThreadList.svelte';
  import Sheet from '../../../components/Sheet/Sheet.svelte';
  import { agentChat } from '../../../i18n/groups/agentChat.js';
  import { useMessages } from '../../../i18n/state.svelte.js';
  import { signedIn } from '../../../state/storage.js';
  import type { AgentChatController } from '../../types.js';

  /** The conversations: a column where the chat is wide, a sheet where it is narrow. */
  let { chat, wide, sheet = $bindable() }: { chat: AgentChatController; wide: boolean; sheet: boolean } = $props();

  const t = useMessages(agentChat);
  // What was typed in the search leaves with the person: a new one always brings a new list.
  const person = $derived((chat.threads, signedIn()));
  async function open(id: string) {
    sheet = false;
    await chat.openThread(id);
  }
</script>

{#snippet list()}
  {#key person}
  <ChatThreadList
    threads={chat.threads}
    activeId={chat.threadId}
    running={chat.running}
    lockOthers={false}
    searchable
    height="100%"
    onselect={open}
    onnew={() => { sheet = false; chat.newThread(); }}
    onrename={chat.options.history?.rename ? (id, name) => void chat.renameThread(id, name) : undefined}
    ondelete={chat.options.history?.remove ? (id) => void chat.removeThread(id) : undefined}
  />
  {/key}
{/snippet}

{#if wide}
  <nav class="ca-agent-chat__side" aria-label={t().agentChat.conversations}>{@render list()}</nav>
{:else}
  <Sheet bind:open={sheet} title={t().agentChat.conversations}>{@render list()}</Sheet>
{/if}
