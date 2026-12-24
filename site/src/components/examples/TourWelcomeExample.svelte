<script lang="ts">
  import { Button, Tour } from '@codeatlasdev/ui';

  let open = $state(false);
  let panel = $state(false);
  const steps = [
    { title: 'Welcome', body: 'A two step look around.' },
    { target: '#tour-late', title: 'Create', body: 'Start a new item here.', before: () => { panel = true; } },
  ];
</script>

<Button onclick={() => { panel = false; open = true; }}>Start the tour</Button>
{#if panel}<Button id="tour-late" variant="outlined">New item</Button>{/if}
<Tour bind:open {steps} />
