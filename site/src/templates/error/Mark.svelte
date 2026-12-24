<script lang="ts">
  // A halyard raises a sail: the mast, the line and the sail it lifts.
  let { size = 28 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
  <path class="sail" d="M12 4 27 24H12Z" />
  <path class="mast" d="M8 3v26M3 29h26" />
</svg>

<style>
  svg { flex-shrink: 0; }
  .sail { fill: var(--ca-brand-main); }
  .mast { fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: square; }
</style>
