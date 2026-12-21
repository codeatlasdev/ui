<script lang="ts">
  /** Harness: the exported Palette with the app's own items, as a journey editor would use it. */
  import { Mail, Timer } from '@lucide/svelte';
  import { Palette } from './index.js';

  let { onadd, expanded = $bindable(false) }: { onadd: (id: string) => void; expanded?: boolean } = $props();
  const items = [
    { id: 'email', label: 'Send email', icon: Mail, description: 'One message to the contact' },
    { id: 'wait', label: 'Wait', icon: Timer },
  ];
</script>

<Palette {items} {onadd} bind:expanded dragType="application/x-journey-step" label="Steps" />
<output data-testid="expanded">{expanded}</output>
