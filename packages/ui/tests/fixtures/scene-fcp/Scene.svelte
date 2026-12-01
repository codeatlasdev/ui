<script lang="ts">
  import { burn, PAYLOAD } from './heavy.js';
  let { paused = false }: { paused?: boolean } = $props();
  const checksum = burn();
</script>

<canvas width="255" height="255" data-paused={paused} data-sum={checksum + PAYLOAD.length}></canvas>
