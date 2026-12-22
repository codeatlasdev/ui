<script lang="ts">
  import { IconTile, Badge, Flex, Stack, catTones } from "@codeatlasdev/ui";
  import { Barcode, CreditCard, QrCode } from "@lucide/svelte";

  // One list per app: every screen that shows a payment method reads its colour from here.
  const methodTone = catTones(["pix", "card", "boleto"]);
  const methods = [
    { id: "pix", name: "Pix", icon: QrCode, note: "Lands in seconds", share: "58%" },
    { id: "card", name: "Credit card", icon: CreditCard, note: "Lands in 30 days", share: "31%" },
    { id: "boleto", name: "Boleto", icon: Barcode, note: "Lands in 2 business days", share: "11%" },
  ] as const;
</script>

<Stack gap="4">
  {#each methods as method (method.id)}
    <Flex align="center" gap="3">
      <IconTile icon={method.icon} tone={methodTone[method.id]} />
      <Stack gap="0">
        <strong>{method.name}</strong>
        <small>{method.note}</small>
      </Stack>
      <Badge tone={methodTone[method.id]} subtle>{method.share}</Badge>
    </Flex>
  {/each}
</Stack>
