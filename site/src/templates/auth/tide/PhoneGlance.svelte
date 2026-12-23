<script lang="ts">
  import { formatCurrency } from '@codeatlasdev/ui/utils/format';
  import { BALANCE, SCHEDULED } from './data';
  import Waterline from './Waterline.svelte';

  // The panel is not there on a phone: one line and the waterline keep the glance, below the actions.
</script>

<aside class="tide-phone" aria-label="Glance">
  <p><span>Maya, today</span> <strong>{formatCurrency(BALANCE)}</strong></p>
  <Waterline />
  <p class="tide-phone__note">Electricity, {formatCurrency(SCHEDULED[0].amount)}, goes out on 28 Dec.</p>
</aside>

<style>
  .tide-phone {
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-2);
    border-top: var(--ca-border-width) solid var(--ca-edge-separator);
    padding-top: var(--ca-space-4);
  }
  p { margin: 0; display: flex; justify-content: space-between; align-items: baseline; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  strong { font-size: var(--ca-font-size-xl); color: var(--ca-text-primary); font-variant-numeric: tabular-nums; }
  .tide-phone__note { font-size: var(--ca-font-size-caption); }
  @media (min-width: 900px) { .tide-phone { display: none; } }
</style>
