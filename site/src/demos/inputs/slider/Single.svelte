<script lang="ts">
  import { Slider } from '@codeatlasdev/ui';

  let volume = $state(60);
  let sleep = $state(7);
</script>

<div class="col">
  <Slider label="Volume" hideLabel={false} showValue bind:value={volume} />
  <Slider label="Sleep last night" hideLabel={false} showValue format={(v) => `${v} of 10`} description="0 is none at all." bind:value={sleep} max={10} />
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
</style>
