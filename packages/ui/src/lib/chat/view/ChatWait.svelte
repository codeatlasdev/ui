<script lang="ts">
  import TypingIndicator from '../../components/Chat/TypingIndicator.svelte';
  import { agentChat } from '../../i18n/groups/agentChat.js';
  import { agentExtra } from '../../i18n/groups/agentExtra.js';
  import { useMessages } from '../../i18n/state.svelte.js';

  /** Nothing has arrived yet. One clock, from the send. */
  let { since, uploading = null }: { since?: number; uploading?: number | null } = $props();

  const x = useMessages(agentExtra);

  const t = useMessages(agentChat);
  let seconds = $state(0);
  $effect(() => {
    const from = since ?? Date.now();
    const timer = setInterval(() => (seconds = Math.floor((Date.now() - from) / 1000)), 1000);
    return () => clearInterval(timer);
  });
</script>

<p class="ca-turn__wait">
  <TypingIndicator />
  <span aria-hidden="true">{uploading !== null ? x().agentExtra.uploading(Math.round(uploading * 100)) : seconds < 2 ? t().agentChat.reading : seconds >= 3 ? t().agentChat.seconds(seconds) : ''}</span>
</p>
