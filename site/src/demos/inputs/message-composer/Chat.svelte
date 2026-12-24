<script lang="ts">
  import {
    ComposerReply,
    EmojiButton,
    MessageComposer,
    TypingIndicator,
    type ComposerSuggestion,
  } from '@codeatlasdev/ui';

  const people: ComposerSuggestion[] = [
    { id: 'ana', label: 'Ana', hint: 'Design' },
    { id: 'anderson', label: 'Anderson', hint: 'Sales' },
    { id: 'bruno', label: 'Bruno', hint: 'Engineering' },
  ];
  const templates: ComposerSuggestion[] = [
    { id: 'hello', label: 'hello', hint: 'Hi! How can I help?' },
    { id: 'thanks', label: 'thanks', hint: 'Thanks for your patience.' },
  ];

  let value = $state('');
  let files = $state<File[]>([]);
  let sent = $state<string[]>([]);
  let replying = $state(true);
  let streaming = $state(false);
</script>

<div class="wrap chat-demo">
  <ul class="log" aria-label="Sent">
    {#each sent as s}<li>{s}</li>{/each}
  </ul>
  <TypingIndicator names={['Bruno', 'Dani']} />
  <MessageComposer
    bind:value
    bind:files
    attach
    accept="image/*,.pdf"
    maxSize={5_000_000}
    maxFiles={4}
    maxLength={500}
    draftKey="demo-composer"
    placeholder="Message"
    {streaming}
    onstop={() => (streaming = false)}
    onescape={() => (replying = false)}
    onsend={(text, f) => {
      sent = [...sent, `${text}${f.length ? ` (${f.length} files)` : ''}`];
    }}
    ontyping={() => {}}
    banner={replying ? reply : undefined}
    triggers={[
      { char: '@', label: 'People', items: (q) => people.filter((p) => p.label.toLowerCase().startsWith(q.toLowerCase())) },
      { char: '/', label: 'Templates', items: (q) => templates.filter((t) => t.label.startsWith(q)), insert: (i) => `${i.hint} ` },
    ]}
  >
    {#snippet trailing()}<EmojiButton onpick={(pick) => (value += pick.emoji)} />{/snippet}
  </MessageComposer>
</div>

{#snippet reply()}<ComposerReply author="Ana" onclose={() => (replying = false)}>Can you send the report today?</ComposerReply>{/snippet}

<style>
  .wrap { display: flex; flex-direction: column; justify-content: flex-end; min-block-size: 26rem; max-inline-size: 32rem; }
  .log { margin: 0; padding: 0 var(--ca-space-4); list-style: none; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
