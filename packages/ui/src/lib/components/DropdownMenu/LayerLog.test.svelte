<script lang="ts">
  import { onLayerChange } from '../../primitives/layer-change.js';
  import DropdownMenu from './DropdownMenu.svelte';
  import DropdownMenuItem from './DropdownMenuItem.svelte';
  let { open }: { open: boolean } = $props();
  // An app that keeps a list of what it was told: `push` reads the state it writes.
  let counts = $state<number[]>([]);
  $effect(() => onLayerChange((change) => void counts.push(change.count)));
</script>

<output>{counts.join(',')}</output>
<DropdownMenu {open} anchor={{ x: 1, y: 1 }}><DropdownMenuItem>Rename</DropdownMenuItem></DropdownMenu>
