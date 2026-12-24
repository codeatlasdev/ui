<script lang="ts">
  import { Progress, TreeView } from '@codeatlasdev/ui';

  type Area = { id: string; label: string; total: string; share: number; children?: Area[] };
  const areas: Area[] = [
    { id: 'ops', label: 'Operations', total: 'R$ 48,200', share: 62, children: [
      { id: 'rent', label: 'Rent', total: 'R$ 30,000', share: 39 },
      { id: 'energy', label: 'Energy', total: 'R$ 18,200', share: 23 },
    ] },
    { id: 'people', label: 'People', total: 'R$ 29,500', share: 38 },
  ];
</script>

<TreeView nodes={areas} expanded={['ops']} aria-label="Spend">
  {#snippet item(area)}
    <span class="row"><span>{area.label}</span><span class="num">{area.total}</span></span>
    <Progress value={area.share} size="sm" label="{area.label} share" />
  {/snippet}
</TreeView>

<style>
  .row { display: flex; justify-content: space-between; gap: var(--ca-space-3); margin-block-end: var(--ca-space-1); }
  .num { font-variant-numeric: tabular-nums; color: var(--ca-text-secondary); }
</style>
