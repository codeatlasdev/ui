<script lang="ts">
  import { Card, Flex, IconButton, IconTile, Stack } from '@codeatlasdev/ui';
  import { SegmentedBar } from '@codeatlasdev/ui/charts';
  import { formatCurrency, formatDate } from '@codeatlasdev/ui/utils/format';
  import { Eye, EyeOff, Zap } from '@lucide/svelte';
  import { BALANCE, MONEY_IN, MONEY_OUT, SCHEDULED, SPENDING } from './data';
  import Waterline from './Waterline.svelte';

  // Glance: what a trusted device may show before sign-in. The eye covers every amount.
  let hidden = $state(false);
  const money = (v: number) => (hidden ? '••••' : formatCurrency(v));
  const bill = SCHEDULED[0];
</script>

<section class="tide-glance" aria-labelledby="glance-title">
  <Stack gap="4">
    <Flex justify="between" align="start" gap="3">
      <div>
        <h2 id="glance-title">Maya's December</h2>
        <p class="tide-glance__note">Glance is on for this device</p>
      </div>
      <IconButton aria-label={hidden ? 'Show amounts' : 'Hide amounts'} onclick={() => (hidden = !hidden)}>
        {#if hidden}<EyeOff size={20} />{:else}<Eye size={20} />{/if}
      </IconButton>
    </Flex>

    <Card>
      <Stack gap="4">
        <div>
          <p class="tide-glance__label">In the account today</p>
          <p class="tide-glance__balance">{money(BALANCE)}</p>
        </div>
        <Waterline />
        <dl class="tide-glance__flow">
          <div><dt>Came in</dt><dd class="is-in">+{money(MONEY_IN)}</dd></div>
          <div><dt>Went out</dt><dd>−{money(MONEY_OUT)}</dd></div>
        </dl>
        {#if !hidden}
          <SegmentedBar items={SPENDING} label="Where December went" format={(v) => formatCurrency(v)} percent={false} />
        {/if}
      </Stack>
    </Card>

    <Card padding="sm">
      <Flex gap="3" align="center">
        <IconTile icon={Zap} tone="cat-4" />
        <div class="tide-glance__bill">
          <p>Electricity</p>
          <p class="tide-glance__note">Next bill, {formatDate(bill.date, 'en-US', { day: 'numeric', month: 'short' })}, paid automatically</p>
        </div>
        <p class="tide-glance__amount">{money(bill.amount)}</p>
      </Flex>
    </Card>
  </Stack>
</section>

<style>
  .tide-glance { container-type: inline-size; }
  h2 { margin: 0; font-family: var(--ca-font-display); font-size: var(--ca-font-size-h3); letter-spacing: var(--ca-heading-tracking); color: var(--ca-text-primary); }
  p, dl, dd { margin: 0; }
  .tide-glance__note, .tide-glance__label, dt { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .tide-glance__balance {
    font-family: var(--ca-font-display);
    /* The figure never outgrows its card: one number cannot wrap. */
    font-size: min(var(--ca-font-size-display-3), 16cqi);
    font-weight: var(--ca-font-weight-heading);
    letter-spacing: var(--ca-heading-tracking);
    line-height: var(--ca-line-height-tight);
    color: var(--ca-text-primary);
    font-variant-numeric: tabular-nums;
  }
  .tide-glance__flow { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8em), 1fr)); gap: var(--ca-space-3); }
  dd, .tide-glance__amount { font-size: var(--ca-font-size-lg); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  dd.is-in { color: var(--ca-semantic-success-fg); }
  .tide-glance__bill { flex: 1; min-width: 0; color: var(--ca-text-primary); }
</style>
