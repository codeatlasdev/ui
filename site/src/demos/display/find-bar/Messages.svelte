<script lang="ts">
  import { Button, FindBar, VirtualList } from "@codeatlasdev/ui";

  const messages = Array.from({ length: 200 }, (_, i) => ({
    id: i,
    text: i % 17 === 0 ? `Order ${i}: João asked about the delivery.` : `Message ${i}`,
  }));
  let list = $state<{ scrollToKey(key: string | number): Promise<boolean> }>();
  let scroller = $state<HTMLElement | null>(null);
  let open = $state(false);
</script>

<Button variant="outlined" onclick={() => (open = true)}>Find in messages</Button>
<FindBar
  texts={messages.map((m) => ({ key: m.id, text: m.text }))}
  container={scroller}
  onjump={(key) => list?.scrollToKey(key)}
  bind:open
/>
<VirtualList bind:this={list} bind:scroller items={messages} getKey={(m) => m.id} label="Messages" height="16rem">
  {#snippet item(m)}<p data-ca-find-key={m.id}>{m.text}</p>{/snippet}
</VirtualList>
