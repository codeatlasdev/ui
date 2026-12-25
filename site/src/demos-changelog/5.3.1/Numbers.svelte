<script lang="ts">
  import { NumberField } from '@codeatlasdev/ui';

  let amount = $state<number | null>(1234.56);
  let price = $state<number | null>(1500);
</script>

<div class="fields">
  <NumberField label="Valor (pt-BR)" locale="pt-BR" bind:value={amount} description="Type 2.500,90 as a Brazilian would." />
  <NumberField label="Price (en-US)" locale="en-US" bind:value={price} description="Type 2,500.90." />
  <dl>
    <div><dt>What the form stores</dt><dd>{amount ?? 'null'}</dd></div>
    <div><dt>What the form stores</dt><dd>{price ?? 'null'}</dd></div>
  </dl>
</div>

<style>
  .fields { --fields-max: 40rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: var(--ca-space-4); inline-size: min(100%, var(--fields-max)); }
  dl { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; row-gap: var(--ca-space-4); margin: 0; }
  dl div { padding: var(--ca-space-3) var(--ca-space-4); border-radius: var(--ca-radius-md); background: var(--ca-surface-sunken); }
  dt { color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-regular); }
  dd { margin: 0; font-family: var(--ca-font-mono); font-variant-numeric: tabular-nums; }
</style>
