<script lang="ts">
  import { Divider, Card, Stack } from '@codeatlasdev/ui';
</script>

<Card p="6" full>
  <Stack gap="4">
    <p><strong>Pickup</strong> Tuesday, 4 pm at the shop</p>
    <Divider />
    <p><strong>Payment</strong> Visa ending in 4417</p>
    <Divider />
    <p><strong>Receipt</strong> Sent to priya@raman.studio</p>
  </Stack>
</Card>

<style>
  p { margin: 0; font-size: var(--ca-font-size-body1); color: var(--ca-text-primary);
  }
  strong { display: block; font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-secondary); }
</style>
