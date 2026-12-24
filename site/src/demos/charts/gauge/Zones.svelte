<script lang="ts">
  import { Card, Grid } from '@codeatlasdev/ui';
  import { GaugeChart, type GaugeZone } from '@codeatlasdev/ui/charts';

  // `until` is a fraction of min..max; `color` is a semantic name or any CSS color.
  const zones: GaugeZone[] = [
    { until: 0.5, color: 'success' },
    { until: 0.8, color: 'warning' },
    { until: 1, color: 'error' },
  ];
  const metrics = [
    { label: 'CPU', value: 67 },
    { label: 'Memory', value: 82 },
    { label: 'Disk', value: 45 },
  ];
</script>

<!-- Columns follow the room the grid has, not the window: a gauge is never drawn narrower than its value. -->
<Grid class="gauges" gap="4">
  {#each metrics as m}
    <Card>
      <p class="label">{m.label}</p>
      <GaugeChart label={m.label} value={m.value} {zones} height="96px" />
    </Card>
  {/each}
</Grid>

<style>
  :global(.gauges) {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--ca-space-unit) * 30)), 1fr));
  }
  .label {
    text-align: center;
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
    font-weight: var(--ca-font-weight-semibold);
    letter-spacing: 0.05em;
    text-transform: uppercase;
    margin: 0 0 var(--ca-space-1);
  }
</style>
