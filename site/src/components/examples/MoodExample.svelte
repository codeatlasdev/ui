<script lang="ts">
  import { Card, MoodCheckin, TeamPulse } from '@codeatlasdev/ui';

  let mine = $state<string>();
</script>

<div class="stack">
  <Card><MoodCheckin value={mine} onchange={(value) => { mine = value; }} /></Card>
  <Card><TeamPulse data={{ answered: 8, total: 11, counts: { bad: 1, okay: 2, good: 4, great: 1 } }} /></Card>
  <Card><TeamPulse label="Design" data={{ answered: 2, total: 4 }} /></Card>
</div>

<style>
  .stack { display: flex; flex-direction: column; gap: var(--ca-space-4); width: 100%; max-width: var(--ca-breakpoint-sm, 30rem); }
</style>
