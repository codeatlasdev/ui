<script lang="ts">
  import { ArrowLeft } from '@lucide/svelte';
  import Button from '../../../components/Button/Button.svelte';
  import IconButton from '../../../components/Button/IconButton.svelte';
  import { agentChat } from '../../../i18n/groups/agentChat.js';
  import { useMessages } from '../../../i18n/state.svelte.js';
  import { usePanelWidth } from '../panel-width.svelte.js';
  import type { AgentChatController } from '../../types.js';

  /** The large result beside the chat: its own heading, a way back and a separator to resize it. */
  let { chat, total }: { chat: AgentChatController; total: () => number } = $props();

  const t = useMessages(agentChat);
  const panelProps = $derived(typeof chat.artifact?.props === 'function' ? chat.artifact.props() : chat.artifact?.props);
  const uid = $props.id();
  const panel = usePanelWidth(() => !!chat.artifact, () => total());
</script>

{#if chat.artifact}
  {@const Panel = chat.artifact.component}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class="ca-agent-chat__separator"
    role="separator"
    aria-orientation="vertical"
    aria-label={t().agentChat.panel}
    aria-valuenow={panel.width}
    aria-valuemin={panel.min}
    tabindex="0"
    onpointerdown={panel.drag}
    onkeydown={(e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      panel.resize(panel.width + (e.key === 'ArrowLeft' ? 24 : -24));
    }}
  ></div>
  <section class="ca-agent-chat__panel" aria-labelledby="{uid}-panel" style="--ca-agent-chat-panel-width:{panel.width}px">
    <div class="ca-agent-chat__header">
      <IconButton variant="ghost" tone="neutral" aria-label={t().agentChat.back} onclick={() => chat.closeArtifact()}><ArrowLeft size={20} /></IconButton>
      <h2 id="{uid}-panel" class="ca-agent-chat__title">{chat.artifact.title}</h2>
      {#each chat.artifact.actions ?? [] as action (action.label)}
        <Button size="sm" variant="outlined" tone="neutral" onclick={action.onclick}>{action.label}</Button>
      {/each}
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="ca-agent-chat__panel-body" tabindex="0" role="group" aria-label={t().agentChat.panel}>
      <Panel {...panelProps} />
    </div>
  </section>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-agent-chat__panel { display: flex; flex: 1; flex-direction: column; min-block-size: 0; min-inline-size: 0; }
    .ca-agent-chat__separator { display: none; }
    .ca-agent-chat__panel-body { flex: 1; overflow: auto; padding: var(--ca-space-3); }
    @container (min-width: 48rem) {
      .ca-agent-chat__panel { flex: 0 1 var(--ca-agent-chat-panel-width); }
      .ca-agent-chat__separator { display: block; flex: none; inline-size: var(--ca-space-2); border-inline-start: var(--ca-border-width) solid var(--ca-outline-subtle); cursor: col-resize; touch-action: none; }
      .ca-agent-chat__separator:hover, .ca-agent-chat__separator:focus-visible { background: var(--ca-action-selected); }
    }
}
</style>
