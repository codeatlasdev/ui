<script lang="ts">
  import { Slider } from '@codeatlasdev/ui';

  let range = $state<[number, number]>([20, 75]);
</script>

<div class="row">
  <span class="label">Price</span>
  <Slider bind:values={range} min={0} max={100} />
  <span class="val">${range[0]} – ${range[1]}</span>
</div>

<style>
  .row {
    --row-max-width: 480px;
    display: flex;
    align-items: center;
    gap: var(--ca-space-3-5);
    width: 100%;
    max-width: var(--row-max-width);
  }

  .label {
    --label-min-width: 76px;
    flex-shrink: 0;
    min-width: var(--label-min-width);
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
  }

  .val {
    --val-min-width: 88px;
    flex-shrink: 0;
    min-width: var(--val-min-width);
    text-align: right;
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-body2);
    font-weight: var(--ca-font-weight-semibold);
    color: var(--ca-brand-text);
  }
</style>
