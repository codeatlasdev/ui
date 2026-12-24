<script lang="ts">
  import { EmailBuilder, parseEmailDesign } from "@codeatlasdev/ui/editor";

  let design = $state(
    parseEmailDesign({
      settings: { subject: "Your order is ready, {{customer.name}}" },
      blocks: [
        { id: "h", type: "heading", level: "2", align: "left", text: "Hello {{customer.name}}" },
        {
          id: "c",
          type: "columns",
          columns: [
            { blocks: [{ id: "a", type: "text", align: "left", text: "**Pick up** at the front desk, Monday to Friday." }] },
            { blocks: [{ id: "b", type: "text", align: "left", text: "**Questions?** Reply to this email." }] },
          ],
        },
        { id: "w", type: "html", html: "<p><small>You get this because you ordered from us.</small></p>" },
      ],
    }),
  );
</script>

<EmailBuilder
  bind:design
  label="Order email"
  variables={[
    { key: "customer.name", label: "Customer name" },
    { key: "order.code", label: "Order code" },
  ]}
/>
