<script lang="ts">
  import { AgentChat, createAgentChat, defineChatTool } from "@codeatlasdev/ui/chat";
  import { callTool, mockAgent, reason, say } from "@codeatlasdev/ui/chat/testing";

  const refund = defineChatTool({
    name: "refund",
    label: { running: "Refunding", done: "Refunded" },
    inputSchema: { type: "object", properties: { order: { type: "string" }, amount: { type: "number" } } },
    approval: ({ order, amount }) => ({ summary: `Refund $${amount} on order ${order}`, risk: "write", editable: ["amount"] }),
    execute: ({ amount }) => ({ refunded: amount }),
    undo: () => {},
  });

  // Swap the mock for your endpoint: agent: "/api/agent"
  const chat = createAgentChat({
    tools: [refund],
    agent: mockAgent(
      {
        refund: [reason("The order arrived damaged."), callTool("find_order", { number: "1042" }, { total: 40 }), callTool("refund", { order: "1042", amount: 40 }), say("Done. The money is on its way.")],
        "*": [say("Your latest order is **#1042**, delivered on Monday. Ask me for a refund to see an approval.")],
      },
      { chunkMs: 30 },
    ),
  });
</script>

<div class="screen">
  <AgentChat {chat} title="Support" suggestions={[{ label: "Latest order", prompt: "Show my latest order" }, { label: "Refund it", prompt: "Refund order 1042" }]} />
</div>

<style>
  .screen { block-size: min(70vh, 36rem); inline-size: 100%; border: var(--ca-border-width) solid var(--ca-outline-subtle); border-radius: var(--ca-radius-lg); overflow: hidden; }
</style>
