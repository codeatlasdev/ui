<script lang="ts">
  import { SummaryLine } from "@codeatlasdev/ui";
</script>

<SummaryLine
  lead="Today"
  parts={[
    { text: "12 overdue", tone: "danger", href: "?status=overdue" },
    { text: "8 from one customer", tone: "warning", href: "?q=acme" },
    { text: "3 paid", tone: "success" },
  ]}
/>
<SummaryLine parts={[]} empty="Nothing needs attention" />
<SummaryLine parts={[]} loading />
