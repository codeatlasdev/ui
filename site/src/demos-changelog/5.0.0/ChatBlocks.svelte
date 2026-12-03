<script lang="ts">
  // One agent turn, built from the AI chat blocks of the package root: the model reasons, calls a read tool, asks
  // before a write, and cites where its answer came from. "Approve" runs the write; "Deny" hands `{ denied: true }`
  // back and nothing runs. The state machine is a few lines here; the blocks do the rest.
  import { ApprovalCard, Button, Reasoning, Sources, StreamControls, ToolCallCard } from '@codeatlasdev/ui';
  import type { ToolPart } from '@codeatlasdev/ui';

  type Step = 'idle' | 'thinking' | 'reading' | 'asking' | 'writing' | 'done' | 'denied';
  let step = $state<Step>('idle');
  let timers: ReturnType<typeof setTimeout>[] = [];
  const after = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const read = $derived<ToolPart>({
    name: 'orders_search',
    state: step === 'reading' ? 'running' : 'output-available',
    input: { status: 'late', since: '7d' },
    output: { count: 3, ids: ['#4821', '#4830', '#4844'] },
  });
  const write = $derived<ToolPart>({
    name: 'customers_send_message',
    state:
      step === 'asking' ? 'approval-requested' : step === 'writing' ? 'running' : step === 'denied' ? 'output-error' : 'output-available',
    input: { to: 3, template: 'late_delivery' },
    output: { sent: 3 },
    errorText: step === 'denied' ? 'Denied by you. Nothing was sent.' : undefined,
  });

  function start() {
    timers.forEach(clearTimeout);
    timers = [];
    const k = reduce() ? 0 : 1;
    step = 'thinking';
    after(1400 * k, () => (step = 'reading'));
    after(2600 * k, () => (step = 'asking'));
  }
  function approve() {
    step = 'writing';
    after(reduce() ? 0 : 1100, () => (step = 'done'));
  }
  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    step = 'idle';
  }

  const status = $derived(step === 'thinking' || step === 'reading' || step === 'writing' ? 'streaming' : 'ready');
  const past = (s: Step) => {
    const order: Step[] = ['idle', 'thinking', 'reading', 'asking', 'writing', 'done'];
    return step === 'denied' ? order.indexOf(s) <= order.indexOf('asking') : order.indexOf(step) >= order.indexOf(s);
  };
</script>

<div class="cb">
  <p class="cb__user">Message the customers whose orders are late this week.</p>

  {#if step === 'idle'}
    <Button size="sm" onclick={start}>Run the turn</Button>
  {:else}
    <div class="cb__turn">
      <Reasoning streaming={step === 'thinking'} durationMs={1400}>
        Late means past the promised date and not delivered. I will find those orders first, then ask before sending
        anything, because a message to a customer cannot be taken back.
      </Reasoning>
      {#if past('reading')}
        <ToolCallCard part={read} label="Search late orders" />
      {/if}
      {#if past('asking')}
        <ToolCallCard part={write} label="Message 3 customers" timeoutMs={0}>
          {#snippet approval()}
            <ApprovalCard
              summary="Send the late-delivery message to 3 customers"
              risk="send"
              details={[
                { label: 'Orders', value: '#4821, #4830, #4844' },
                { label: 'Template', value: 'Late delivery, with a new date' },
              ]}
              onapprove={approve}
              ondeny={() => (step = 'denied')}
            />
          {/snippet}
        </ToolCallCard>
      {/if}
      {#if step === 'done'}
        <p class="cb__answer">Sent to the 3 customers. Each message has the new delivery date from the carrier.</p>
        <Sources sources={[{ title: 'Orders, status late, last 7 days' }, { title: 'Carrier tracking, 3 parcels' }]} idPrefix="cl5" />
      {:else if step === 'denied'}
        <p class="cb__answer">Nothing was sent. The 3 orders are still listed above if you want to handle them by hand.</p>
      {/if}
      <div class="cb__controls">
        <StreamControls {status} onstop={stop} onregenerate={start} />
      </div>
    </div>
  {/if}
</div>

<style>
  .cb {
    display: grid;
    gap: var(--ca-space-4);
    justify-items: start;
    inline-size: min(100%, 36rem);
    margin-inline: auto;
    text-align: start;
  }
  .cb__user {
    justify-self: end;
    max-inline-size: 26rem;
    margin: 0;
    padding: var(--ca-space-3) var(--ca-space-4);
    border-radius: var(--ca-radius-lg) var(--ca-radius-lg) var(--ca-radius-xs) var(--ca-radius-lg);
    background: var(--ca-action-selected);
  }
  .cb__turn {
    display: grid;
    gap: var(--ca-space-3);
    inline-size: 100%;
  }
  .cb__answer {
    margin: 0;
  }
  .cb__controls {
    display: flex;
    justify-content: flex-start;
  }
</style>
