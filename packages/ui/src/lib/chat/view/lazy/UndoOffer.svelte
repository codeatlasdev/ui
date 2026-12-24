<script lang="ts">
  import { tick } from 'svelte';
  import Button from '../../../components/Button/Button.svelte';
  import { agentChat } from '../../../i18n/groups/agentChat.js';
  import { agentExtra } from '../../../i18n/groups/agentExtra.js';
  import { useMessages } from '../../../i18n/state.svelte.js';
  import { toolLabel } from '../../tools.js';
  import type { AgentChatController, ToolTurnPart } from '../../types.js';

  /** Undo of the actions of a turn, while their time lasts. It says what it reverts, then asks. */
  let { chat, calls }: { chat: AgentChatController; calls: ToolTurnPart[] } = $props();

  const t = useMessages(agentChat);
  const x = useMessages(agentExtra);
  let now = $state(Date.now());
  let asking = $state<string>();
  let root = $state<HTMLElement>();
  const outcome = $state<Record<string, 'done' | 'failed'>>({});
  const open = (id: string) => (chat.canUndo(id) ?? 0) > now;
  const any = $derived(calls.some((c) => open(c.id)));
  $effect(() => {
    // The clock stops while the question is on screen, so it does not vanish under the thumb.
    if (!any || asking) return;
    const timer = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(timer);
  });
  const name = (call: ToolTurnPart) => toolLabel(chat.options.tools?.find((tool) => tool.name === call.name), call.name, true);

  async function ask(id: string) {
    asking = id;
    await tick();
    root?.querySelector<HTMLElement>('[data-keep] button, button[data-keep]')?.focus();
  }
  async function run(id: string) {
    asking = undefined;
    try {
      await chat.undo(id);
      outcome[id] = 'done';
    } catch {
      outcome[id] = 'failed';
    }
  }
</script>

<div class="ca-turn__undo" bind:this={root}>
  {#each calls as call (call.id)}
    {#if outcome[call.id] === 'done'}
      <p class="ca-turn__note">{t().agentChat.undone}</p>
    {:else if asking === call.id}
      <div class="ca-turn__note" role="group" aria-label={x().agentExtra.undoAsk(name(call))}>
        <span>{x().agentExtra.undoAsk(name(call))}</span>
        <Button size="sm" data-keep onclick={() => (asking = undefined)}>{x().agentExtra.keep}</Button>
        <Button size="sm" variant="outlined" tone="neutral" onclick={() => run(call.id)}>{t().agentChat.undo}</Button>
      </div>
    {:else if open(call.id)}
      <p class="ca-turn__note">
        <Button size="sm" variant="outlined" tone="neutral" onclick={() => ask(call.id)}>{t().agentChat.undo}: {name(call)}</Button>
        {#if outcome[call.id] === 'failed'}<span role="alert">{t().agentChat.undoFailed}</span>{/if}
      </p>
    {/if}
  {/each}
</div>
