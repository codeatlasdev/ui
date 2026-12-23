<script lang="ts">
  import { Progress } from '@codeatlasdev/ui';
</script>

<div class="col">
  {#each [25, 50, 75, 100] as v}
    <div class="row">
      <span class="label">{v}%</span>
      <Progress value={v} label="{v} percent" />
    </div>
  {/each}
  <div class="row">
    <span class="label">112%</span>
    <Progress value={112} marker={80} meter tone="error" label="Budget used" />
  </div>
  <div class="row">
    <span class="label">Goal</span>
    <Progress shape="ring" size="md" value={62} marker={75} tone="warning" meter label="Monthly goal">62%</Progress>
  </div>
</div>

<style>
  .col { --col-max-width: 480px; display: flex; flex-direction: column; gap: var(--ca-space-4); width: 100%; max-width: var(--col-max-width); }
  .row { display: flex; align-items: center; gap: var(--ca-space-3-5); }
  .label {
    --label-min-width: 64px;
    font-size: var(--ca-font-size-caption);
    font-family: var(--ca-font-mono);
    color: var(--ca-text-secondary);
    min-width: var(--label-min-width);
    flex-shrink: 0;
    text-align: right;
  }
</style>
