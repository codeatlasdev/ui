<script lang="ts">
  import { DatePicker, DateRangePicker } from "@codeatlasdev/ui";

  let day = $state("2026-03-10");
  let period = $state({ start: "2026-03-01", end: "2026-03-05" });
</script>

<DatePicker label="Day" bind:value={day} clearable />
<DateRangePicker label="Period" bind:value={period} />
<p>{day} / {period.start} to {period.end}</p>
