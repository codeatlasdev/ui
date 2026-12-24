<script lang="ts">
  import { Card, Chip, Flex, Stack } from '@codeatlasdev/ui';

  const orders = [
    { title: 'Order 1042, Harbour Cycles', total: '$318.00', tags: ['Paid', 'Pickup', 'Repeat customer'] },
    { title: 'Order 1043, Fern Street Café', total: '$96.50', tags: ['Due Friday', 'Delivery'] },
    { title: 'Order 1044, Torra', total: '$540.00', tags: ['Draft', 'Wholesale', 'Needs stock'] },
  ];
</script>

<Stack gap="3">
  {#each orders as order (order.title)}
    <Card title={order.title} headingLevel={3} full>
      <Stack gap="2">
        <strong>{order.total}</strong>
        <Flex gap="2" wrap>
          {#each order.tags as tag (tag)}<Chip label={tag} />{/each}
        </Flex>
      </Stack>
    </Card>
  {/each}
</Stack>
