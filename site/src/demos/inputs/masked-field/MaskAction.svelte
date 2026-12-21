<script lang="ts">
  import { mask, maskCPF } from '@codeatlasdev/ui/forms';

  let value = $state('');
</script>

<div class="col">
  <label class="lbl" for="mask-action-input">Plain input with <code>mask</code></label>
  <input id="mask-action-input" class="native" {@attach mask(maskCPF)} bind:value placeholder="000.000.000-00" inputmode="numeric" />
  <p class="out">value = {value || '–'}</p>
</div>

<style>
  .col {
    --col-max-width: 400px;
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-2);
    width: 100%;
    max-width: var(--col-max-width);
  }

  .lbl {
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
  }

  .native {
    height: var(--ca-control-height-lg);
    padding: 0 var(--ca-space-3);
    border: 1px solid var(--ca-outline-default);
    border-radius: var(--ca-radius-md);
    background: transparent;
    color: var(--ca-text-primary);
    font: inherit;
  }

  .out {
    margin: 0;
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
  }
</style>
