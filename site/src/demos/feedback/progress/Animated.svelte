<script lang="ts">
  import { Button, Card, Progress, Stack } from '@codeatlasdev/ui';
  import { onDestroy } from 'svelte';

  let value = $state(40);
  let running = $state(false);
  let timer: ReturnType<typeof setInterval> | undefined;

  function start() {
    value = 0;
    running = true;
    timer = setInterval(() => {
      value = Math.min(100, value + 5);
      if (value >= 100) {
        clearInterval(timer);
        running = false;
      }
    }, 100);
  }

  onDestroy(() => clearInterval(timer));
  const files = [
    { name: 'price-list.pdf', size: '240 KB' },
    { name: 'shop-front.jpg', size: '1.8 MB' },
  ];
</script>

<Card title="Uploading 3 files" headingLevel={3} full>
  <Stack gap="4">
    <div>
      <p><span>spring-brochure.pdf</span><span>{value}%</span></p>
      <Progress {value} label="spring-brochure.pdf" />
    </div>
    {#each files as file (file.name)}
      <div>
        <p><span>{file.name}</span><span>{file.size}, done</span></p>
        <Progress value={100} label={file.name} />
      </div>
    {/each}
    <Button variant="outlined" disabled={running} onclick={start}>{running ? 'Uploading…' : 'Upload again'}</Button>
  </Stack>
</Card>

<style>
  p { display: flex; justify-content: space-between; gap: var(--ca-space-3); margin: 0 0 var(--ca-space-1); font-size: var(--ca-font-size-body2); font-variant-numeric: tabular-nums; }
  p span:last-child { color: var(--ca-text-secondary); }
</style>
