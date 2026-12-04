<script lang="ts">
  let { paused = false, label = 'scene' }: { paused?: boolean; label?: string } = $props();
</script>
<div data-testid="scene" data-paused={paused} aria-label={label} role="img" style="width:40px;height:40px"></div>
