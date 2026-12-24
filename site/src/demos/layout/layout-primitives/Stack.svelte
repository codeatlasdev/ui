<script lang="ts">
  import { Stack, Flex, Box } from '@codeatlasdev/ui';
</script>

<Stack gap="3" p="4" class="order-card">
  <Flex gap="3" align="center" justify="between" wrap>
    <strong>Order 4821</strong>
    <Box class="chip" px="3" py="1">Ready for pickup</Box>
  </Flex>
  <Box class="chip" p="4">Canvas pannier, black. Stack puts space between rows, Flex lays out one row, Box adds padding.</Box>
</Stack>

<style>
  :global(.order-card) { inline-size: 100%; max-inline-size: 28rem; }
  :global(.chip) { background: var(--ca-surface-raised); border-radius: var(--ca-radius-md); box-shadow: inset 0 0 0 1px var(--ca-outline-subtle); font-size: var(--ca-font-size-body2); }
</style>
