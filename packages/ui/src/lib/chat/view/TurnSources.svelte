<script lang="ts">
  import Sources from '../../components/Chat/Sources.svelte';
  import Button from '../../components/Button/Button.svelte';
  import { agentExtra } from '../../i18n/groups/agentExtra.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import type { AgentChatController, TurnSourceItem } from '../types.js';

  /** The list under an answer: three, then the rest on demand. A plain click can go to `onsource`. */
  let { chat, sources, idPrefix, all = $bindable(false) }: {
    chat: AgentChatController;
    sources: readonly TurnSourceItem[];
    idPrefix: string;
    all?: boolean;
  } = $props();

  const x = useMessages(agentExtra);

  function intercept(e: MouseEvent) {
    const onsource = chat.options.onsource;
    const link = (e.target as Element).closest('a');
    if (!onsource || !link || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const source = sources.find((s) => s.url && link.getAttribute('href') === s.url);
    if (!source) return;
    e.preventDefault();
    onsource(source, e);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="ca-turn__sources" onclick={intercept}>
  <Sources sources={all ? sources : sources.slice(0, 3)} {idPrefix} />
  {#if !all && sources.length > 3}
    <Button size="sm" variant="ghost" tone="neutral" onclick={() => (all = true)}>{x().agentExtra.moreSources(sources.length - 3)}</Button>
  {/if}
</div>
