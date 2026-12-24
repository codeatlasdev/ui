<script lang="ts">
  import { untrack } from "svelte";
  import { AgentChat, createAgentChat } from "@codeatlasdev/ui/chat";
  import { callTool, drop, fail, hold, mockAgent, reason, say, type Step } from "@codeatlasdev/ui/chat/testing";
  import { Button, ButtonGroup } from "@codeatlasdev/ui";

  const states: Record<string, Step[]> = {
    Waiting: [hold()],
    Working: [reason("Checking the order."), callTool("find_order", { number: "1042" }, { total: 40 }), hold()],
    Streaming: [say("The order left the warehouse on Monday and is on its way."), hold()],
    Stopped: [say("The order left the warehouse"), hold()],
    Queued: [hold()],
    Answered: [say("It arrives **tomorrow**.")],
    Failed: [fail("internal", "The server could not answer.")],
    "Rate limited": [fail("rate_limited")],
    "Connection lost": [say("The order"), drop()],
    "Not sent": [],
  };

  let shown = $state("Answered");
  const offline = async (): Promise<never> => {
    throw new Error("The upload failed.");
  };
  const chat = $derived(
    createAgentChat({
      agent: mockAgent({ "*": states[shown] ?? [] }, { chunkMs: 60 }),
      attachments: { accept: "image/*,.pdf,.txt", ...(shown === "Not sent" && { upload: offline }) },
    }),
  );
  // Sent from an effect: the server and the first client render both draw the empty chat.
  $effect(() => {
    const open = chat;
    const name = untrack(() => shown);
    const text = "Where is my order?";
    untrack(() => open.send(name === "Not sent" ? { text, files: [new File(["1042"], "order.txt", { type: "text/plain" })] } : text));
    if (name === "Queued") untrack(() => open.send("And the refund?"));
    const stop = name === "Stopped" ? setTimeout(() => open.stop(), 800) : undefined;
    return () => {
      clearTimeout(stop);
      open.destroy();
    };
  });
</script>

<div class="states">
  <ButtonGroup aria-label="State">
    {#each Object.keys(states) as name (name)}
      <Button size="sm" variant={shown === name ? "outlined" : "ghost"} aria-pressed={shown === name} onclick={() => (shown = name)}>{name}</Button>
    {/each}
  </ButtonGroup>
  <div class="screen">
    {#key chat}<AgentChat {chat} title="Support" />{/key}
  </div>
</div>

<style>
  .states { display: grid; gap: var(--ca-space-3); inline-size: 100%; min-inline-size: 0; }
  .states :global([role="group"]) { flex-wrap: wrap; }
  .screen { block-size: 24rem; border: var(--ca-border-width) solid var(--ca-edge-surface); border-radius: var(--ca-radius-lg); overflow: hidden; }
</style>
