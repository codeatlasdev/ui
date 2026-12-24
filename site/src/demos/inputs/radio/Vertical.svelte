<script lang="ts">
  import { RadioGroup } from '@codeatlasdev/ui';

  let delivery = $state('pickup');

  const options = [
    { value: 'pickup', label: 'Pick up at the shop' },
    { value: 'courier', label: 'Bike courier, same day' },
    { value: 'post', label: 'Post, 3 to 5 days' },
  ];
</script>

<RadioGroup items={options} bind:value={delivery} />
<p class="out">Selected: <code>{delivery}</code></p>

<style>
  .out {
    flex-basis: 100%;
    margin: 0;
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
  }
</style>
