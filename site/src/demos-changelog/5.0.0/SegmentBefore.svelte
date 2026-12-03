<script lang="ts">
  import { SegmentedControl } from '@codeatlasdev/ui';
  let v = $state('priority');
</script>

<div class="seg">
  <SegmentedControl
    aria-label="Discount (4.x default)"
    fullWidth
    sizing="equal"
    bind:value={v}
    items={[
      { value: 'priority', label: 'Priority support' },
      { value: 'none', label: 'No discount (referral only)' },
      { value: 'full', label: 'Plan fully waived' },
    ]}
  />
</div>

<style>
  .seg { max-inline-size: 22rem; margin-inline: auto; }
</style>
