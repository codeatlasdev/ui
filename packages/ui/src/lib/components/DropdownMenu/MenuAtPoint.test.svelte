<script lang="ts">
  import DropdownMenu from './DropdownMenu.svelte';
  import DropdownMenuItem from './DropdownMenuItem.svelte';
  let { point, inline = false }: { point: { x: number; y: number } | null; inline?: boolean } = $props();
</script>

<div data-testid="pane" style="transform:translateZ(0);overflow:hidden">
  <DropdownMenu open={!!point} anchor={point} {inline}><DropdownMenuItem>Rename</DropdownMenuItem></DropdownMenu>
</div>
