<script lang="ts">
  import { TimePlayer } from '@codeatlasdev/ui';

  const days = Array.from({ length: 30 }, (_, i) => new Date(2026, 2, i + 1));
  const orders = [12, 18, 15, 22, 31, 40, 9, 14, 19, 17, 25, 36, 44, 11, 16, 21, 20, 29, 38, 47, 13, 18, 24, 23, 33, 41, 52, 15, 22, 27];
  let range = $state<{ start: Date; end: Date }>();
</script>

<TimePlayer {days} values={orders} bind:range label="Orders by day" format={(n) => `${n} orders`} />
