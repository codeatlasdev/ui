<script lang="ts">
  import { Card, catTones, Flex, IconTile, SimpleTable, Stack } from '@codeatlasdev/ui';
  import { Barcode, CreditCard, QrCode } from '@lucide/svelte';
  import { KIND_NAME, money, PAYMENTS } from './payments';

  // One list for the whole app: Pix has this colour on every screen.
  const tone = catTones(['pix', 'card', 'boleto']);
  const icon = { pix: QrCode, card: CreditCard, boleto: Barcode };
</script>

<Card title="Payments today" padding="none">
  <SimpleTable>
    <thead><tr><th>Customer</th><th class="num">Total</th></tr></thead>
    <tbody>
      {#each PAYMENTS as p (p.id)}
        <tr>
          <td>
            <Flex align="center" gap="3">
              <IconTile icon={icon[p.kind]} tone={tone[p.kind]} />
              <Stack gap="0"><strong>{p.who}</strong><small>{KIND_NAME[p.kind]}, {p.when}</small></Stack>
            </Flex>
          </td>
          <td class="num">{money(p.total)}</td>
        </tr>
      {/each}
    </tbody>
  </SimpleTable>
</Card>
