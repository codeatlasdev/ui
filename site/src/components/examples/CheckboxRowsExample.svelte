<script lang="ts">
  import { CheckboxGroup, Switch } from '@codeatlasdev/ui';

  let value = $state(['orders']);
  let locked = $state(false);
  const items = [
    { value: 'orders', label: 'Orders', description: 'Read and edit orders' },
    { value: 'reports', label: 'Reports', description: 'See sales and stock reports' },
    { value: 'billing', label: 'Billing', disabled: true, description: 'Ask an administrator' },
  ];
</script>

<div class="stack">
  <Switch label="Read only" bind:checked={locked} />
  <CheckboxGroup label="Allow access to" variant="cards" columns={1} {items} bind:value readonly={locked} />
</div>

<style>
  .stack { display: flex; flex-direction: column; gap: var(--ca-space-4); width: 100%; max-width: var(--ca-breakpoint-sm, 30rem); }
</style>
