<script lang="ts">
  import { Card, Stack, SummaryLine } from "@codeatlasdev/ui";
</script>

<Stack gap="3">
  <Card title="Invoices" headingLevel={3} full>
    <SummaryLine
      lead="Today"
      parts={[
        { text: "12 overdue", tone: "error", href: "?status=overdue" },
        { text: "8 from one customer", tone: "warning", href: "?q=acme" },
        { text: "3 paid", tone: "success" },
      ]}
    />
  </Card>
  <Card title="Support" headingLevel={3} full>
    <SummaryLine parts={[]} empty="Nothing needs attention" />
  </Card>
  <Card title="Stock, still loading" headingLevel={3} full>
    <SummaryLine parts={[]} loading />
  </Card>
</Stack>
