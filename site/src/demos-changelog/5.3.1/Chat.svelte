<script lang="ts">
  import { AgentChat, createAgentChat, defineChatTool } from '@codeatlasdev/ui/chat';
  import { callTool, mockAgent, reason, say } from '@codeatlasdev/ui/chat/testing';

  const findOrder = defineChatTool({
    name: 'find_order',
    label: { running: 'Looking up the order', done: 'Order found' },
    inputSchema: { type: 'object', properties: { number: { type: 'string' } } },
    sources: () => [{ key: 'order', title: 'Order 1042, delivered on Monday' }],
  });
  const refund = defineChatTool({
    name: 'refund',
    label: { running: 'Refunding', done: 'Refunded' },
    inputSchema: { type: 'object', properties: { order: { type: 'string' }, amount: { type: 'number' } } },
    approval: ({ order, amount }) => ({ summary: `Refund $${amount} on order ${order}`, risk: 'write', editable: ['amount'] }),
    execute: ({ amount }) => ({ refunded: amount }),
    undo: () => {},
  });

  // Swap the mock for your endpoint: agent: "/api/agent"
  const chat = createAgentChat({
    tools: [findOrder, refund],
    agent: mockAgent(
      {
        refund: [
          reason('The lamp arrived broken, so the order qualifies for a refund.'),
          callTool('find_order', { number: '1042' }, { total: 40 }),
          callTool('refund', { order: '1042', amount: 40 }),
          say('Done. The money is on its way, and you can still undo it.'),
        ],
        '*': [callTool('find_order', { number: '1042' }, { total: 40 }), say('Your last order is **#1042**, a desk lamp for $40. It was delivered on Monday. [#order]')],
      },
      { chunkMs: 30 }
    ),
  });
</script>

<div class="screen">
  <AgentChat {chat} title="Support" suggestions={[{ label: 'Refund my broken lamp', prompt: 'Refund my broken lamp' }, { label: 'Where is my order?', prompt: 'Where is my order?' }]} />
</div>

<style>
  .screen { --screen-height: 34rem; block-size: min(75vh, var(--screen-height)); inline-size: 100%; border-radius: var(--ca-radius-lg); overflow: hidden; }
</style>
