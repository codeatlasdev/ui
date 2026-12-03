<script lang="ts">
  import { Card } from '@codeatlasdev/ui';
</script>

<div class="row">
  <Card tone="brand" class="accent">
    <p class="title">Tinted</p>
    <p class="text">Brand tint over the fill.</p>
  </Card>
  <Card glow class="accent">
    <p class="title">Glowing</p>
    <p class="text">Brand halo behind the surface.</p>
  </Card>
</div>

<style>
  .row { display: flex; flex-wrap: wrap; gap: var(--ca-space-3); width: 100%; }
  :global(.accent) { --demo-min-width: 200px; flex: 1; min-width: var(--demo-min-width); }
  .title { margin: 0 0 var(--ca-space-1); font-size: var(--ca-font-size-h5); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .text { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
