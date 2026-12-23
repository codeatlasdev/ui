<script lang="ts">
  import { MatrixGrid } from '@codeatlasdev/ui/charts';

  const people = ['Ana', 'Bruno', 'Carla'];
  const days = Array.from({ length: 14 }, (_, i) => String(i + 1).padStart(2, '0'));
  const tones = ['success', 'warning', 'error'] as const;
  let picked = $state('Pick a cell');
</script>

<MatrixGrid
  label="Daily goal"
  rows={people}
  columns={days}
  cell={(r, c) => ({ tone: tones[(r + c * 2) % 3], tip: `${(r + c) % 9} sales` })}
  legend={[
    { tone: 'success', label: 'Goal met' },
    { tone: 'warning', label: 'Half or more' },
    { tone: 'error', label: 'Below half' },
  ]}
  onselect={(r, c) => (picked = `${people[r]}, day ${days[c]}`)}
/>
<p>{picked}</p>
