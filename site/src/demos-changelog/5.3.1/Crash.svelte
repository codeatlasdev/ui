<script lang="ts">
  import { Button, CrashBoundary, Stat } from '@codeatlasdev/ui';

  type Report = { total: string } | null;
  let report = $state<Report>({ total: '$48,210' });
</script>

<div class="app">
  <header><strong>Harbour Cycles</strong><Button size="sm" variant="outlined" onclick={() => (report = null)}>Break the report</Button></header>
  <div class="page">
    <!-- The data came back empty and the screen reads a field of it: it throws while it renders. -->
    <CrashBoundary onerror={() => (report = { total: '$48,210' })}>
      <Stat label="Sales this month" value={(report as { total: string }).total} />
    </CrashBoundary>
  </div>
  <footer>The menu, the header and this line stay where they are.</footer>
</div>

<style>
  .app { --app-max: 30rem; inline-size: min(100%, var(--app-max)); border-radius: var(--ca-radius-lg); background: var(--ca-surface-sunken); overflow: hidden; }
  header { display: flex; align-items: center; justify-content: space-between; gap: var(--ca-space-3); padding: var(--ca-space-3) var(--ca-space-4); }
  .page { --page-height: 10rem; display: grid; place-items: center; min-block-size: var(--page-height); padding: var(--ca-space-4); background: var(--ca-surface-base); }
  footer { padding: var(--ca-space-3) var(--ca-space-4); color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
