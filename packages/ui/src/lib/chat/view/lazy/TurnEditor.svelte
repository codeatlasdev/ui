<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '../../../components/Button/Button.svelte';
  import { agentChat } from '../../../i18n/groups/agentChat.js';
  import { useMessages } from '../../../i18n/state.svelte.js';

  /** A sent question, being rewritten: Enter saves, Shift+Enter breaks the line, Escape cancels. */
  let { initial, onsave, oncancel }: { initial: string; onsave: (text: string) => void; oncancel: () => void } = $props();

  const t = useMessages(agentChat);
  let draft = $state(untrack(() => initial));
  const focus = (node: HTMLTextAreaElement) => {
    node.focus();
    node.setSelectionRange(node.value.length, node.value.length);
  };
  const save = () => draft.trim() && onsave(draft);
</script>

<div class="ca-turn__editor">
  <textarea
    class="ca-turn__field"
    aria-label={t().agentChat.edit}
    rows="3"
    bind:value={draft}
    {@attach focus}
    onkeydown={(e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); oncancel(); }
      else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(); }
    }}
  ></textarea>
  <div class="ca-turn__row">
    <Button size="sm" onclick={save}>{t().agentChat.save}</Button>
    <Button size="sm" variant="ghost" tone="neutral" onclick={oncancel}>{t().agentChat.cancel}</Button>
  </div>
</div>
