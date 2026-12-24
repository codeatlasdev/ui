<script lang="ts">
  import { Card, Flex, Stack } from '@codeatlasdev/ui';
  import { Sparkline } from '@codeatlasdev/ui/charts';

  const items = [
    { label: 'Weekly sessions', value: '1,240', data: [42, 38, 55, 61, 48, 72, 65], trend: 'up' as const },
    { label: 'Bounce rate', value: '35%', data: [38, 41, 37, 43, 36, 39, 35], trend: 'down' as const },
    { label: 'Pages per visit', value: '3.6', data: [3.2, 3.4, 3.1, 3.5, 3.3, 3.4, 3.6], trend: 'neutral' as const },
  ];
</script>

<Stack gap="3">
  {#each items as s (s.label)}
    <Card full>
      <Flex justify="between" align="baseline">
        <span class="label">{s.label}</span>
        <strong>{s.value}</strong>
      </Flex>
      <Sparkline data={s.data} variant="bar" trend={s.trend} label={s.label} height="48px" />
    </Card>
  {/each}
</Stack>

<style>
  .label { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
