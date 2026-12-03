<script lang="ts">
  import { Progress } from '@codeatlasdev/ui';
</script>

<div class="col">
  <div class="row">
    <span class="label">Loading</span>
    <Progress indeterminate label="Loading content" />
  </div>
  <div class="row">
    <span class="label">Syncing</span>
    <Progress indeterminate label="Syncing data" />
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
