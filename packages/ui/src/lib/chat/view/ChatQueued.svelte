<script lang="ts">
  import '../../components/bare-button.css';
  import { agentChat } from '../../i18n/groups/agentChat.js';
  import { agentExtra } from '../../i18n/groups/agentExtra.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import type { AgentChatController } from '../types.js';

  /** A message that waits: for the network, for the answer before it, or for the person after Stop. */
  let { chat, id }: { chat: AgentChatController; id: string } = $props();

  const t = useMessages(agentChat);
  const x = useMessages(agentExtra);
  let online = $state(true);
  $effect(() => void (online = navigator.onLine !== false));
  const idle = $derived(chat.status === 'ready' || chat.status === 'error');
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<p class="ca-turn__note">
  {online ? t().agentChat.queued : x().agentExtra.offline}
  {#if idle && online}
    <button type="button" class="ca-turn__remove ca-x-bare-button" onclick={() => chat.sendQueued(id)}>{x().agentExtra.sendNow}</button>
  {/if}
  <button type="button" class="ca-turn__remove ca-x-bare-button" onclick={() => chat.unqueue(id)}>{t().agentChat.remove}</button>
</p>
