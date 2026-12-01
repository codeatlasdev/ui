<script lang="ts">
  import { Card, Screen, type ScreenDecision } from '@codeatlasdev/ui';
  import { Copy, Download, Share2, Trash2 } from '@lucide/svelte';

  let done = $state('');
  let decisions = $state<ScreenDecision[]>([]);
  const act = (label: string) => () => {
    done = label;
  };
  const moved = $derived(decisions.filter((d) => d.reason === 'container-width').map((d) => d.action));
</script>

<Card flush full>
  <Screen
    kind="record"
    entity={{ title: 'Renewal of Acme Corp', id: 'd1f21275', type: 'Deal' }}
    primary={{ id: 'send', label: 'Send proposal', run: act('Proposal sent') }}
    secondary={[
      { id: 'export', label: 'Export', icon: Download, run: act('Exported') },
      { id: 'duplicate', label: 'Duplicate', icon: Copy, run: act('Duplicated') },
      { id: 'share', label: 'Share', icon: Share2, run: act('Shared') },
    ]}
    destructive={[{ id: 'delete', label: 'Delete deal', icon: Trash2, run: act('Deleted'), confirm: { title: 'Delete this deal?', description: 'The proposal and its history are removed for everyone.', confirmLabel: 'Delete deal' } }]}
    status={[
      { tone: 'warning', label: 'Overdue invoice' },
      { tone: 'info', label: 'Renewal in 30 days' },
    ]}
    ondecisions={(d) => (decisions = d)}
  >
    <p class="deal__note">Owner: Ana Souza. Stage: negotiation. Next step: send the revised proposal.</p>
    <p class="deal__note" aria-live="polite">{done ? `Done: ${done}.` : 'Choose an action.'}</p>
    <p class="deal__note">{moved.length ? `In the menu because the header is narrow: ${moved.join(', ')}.` : 'Every secondary action fits in the header.'}</p>
  </Screen>
</Card>

<style>
  .deal__note { margin: 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
