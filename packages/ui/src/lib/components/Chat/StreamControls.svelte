<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { RefreshCw, RotateCcw, Square } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import Button from '../Button/Button.svelte';
  import type { StreamStatus } from './chat.js';
  const t = useMessages(aiChat);

  /**
   * StreamControls: the one button the stream needs now. While it is `submitted` or `streaming`: Stop.
   * After a failure (`error`): Try again. When it is `ready`: Regenerate. A button shows only when its
   * handler is given. Retry must not add the question a second time: drop the failed turn first
   * (`trimFailedTurn`) or resend by message id.
   *
   * Usage:
   *   <StreamControls status={chat.status} onstop={chat.stop} onretry={retry} onregenerate={regenerate} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    status: StreamStatus;
    onstop?: () => void;
    onretry?: () => void;
    onregenerate?: () => void;
    class?: string;
  }
  let { status, onstop, onretry, onregenerate, class: className = '', ...rest }: Props = $props();
</script>

<div {...rest} class="ca-stream {className}">
  {#if status === 'submitted' || status === 'streaming'}
    <Button size="sm" variant="outlined" tone="neutral" onclick={onstop}>
      {#snippet leading()}<Square size={14} stroke-width={2} aria-hidden="true" />{/snippet}
      {t().aiChat.stream.stop}
    </Button>
  {:else if status === 'error'}
    {#if onretry}
      <Button size="sm" variant="outlined" onclick={onretry}>
        {#snippet leading()}<RotateCcw size={14} stroke-width={2} aria-hidden="true" />{/snippet}
        {t().aiChat.stream.retry}
      </Button>
    {/if}
  {:else if onregenerate}
    <Button size="sm" variant="ghost" tone="neutral" onclick={onregenerate}>
      {#snippet leading()}<RefreshCw size={14} stroke-width={2} aria-hidden="true" />{/snippet}
      {t().aiChat.stream.regenerate}
    </Button>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-stream { display: inline-flex; flex-wrap: wrap; gap: var(--ca-space-2); }
}
</style>
