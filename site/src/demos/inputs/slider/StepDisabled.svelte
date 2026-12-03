<script lang="ts">
  import { Slider } from '@codeatlasdev/ui';

  let stepped = $state(50);
</script>

<div class="col">
  <div class="row">
    <span class="label">Step 10</span>
    <Slider bind:value={stepped} min={0} max={100} step={10} />
    <span class="val">{stepped}</span>
  </div>
  <div class="row">
    <span class="label">Disabled</span>
    <Slider value={35} disabled />
    <span class="val">35</span>
  </div>
</div>

<style>
  .col {
    --col-max-width: 480px;
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-5);
    width: 100%;
    max-width: var(--col-max-width);
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--ca-space-3-5);
  }

  .label {
    --label-min-width: 76px;
    flex-shrink: 0;
    min-width: var(--label-min-width);
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
  }

  .val {
    --val-min-width: 64px;
    flex-shrink: 0;
    min-width: var(--val-min-width);
    text-align: right;
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-body2);
    font-weight: var(--ca-font-weight-semibold);
    color: var(--ca-brand-text);
  }
</style>
