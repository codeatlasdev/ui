<script lang="ts">
  import { useFormat } from './use-format.svelte.js';

  const format = useFormat();
</script>

<p>{format.date('2026-11-28')} | {format.currency(1240, 'BRL')} | {format.number(1234.5)} | {format.percent(0.125)}</p>
