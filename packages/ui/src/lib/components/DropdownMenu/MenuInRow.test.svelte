<script lang="ts">
  import DropdownMenu from './DropdownMenu.svelte';
  import DropdownMenuItem from './DropdownMenuItem.svelte';
  let { onlog }: { onlog: (what: string) => void } = $props();
</script>

<div
  role="button"
  tabindex="0"
  data-testid="row"
  onclick={() => onlog('ROW')}
  onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onlog('ROW key')}
>
  File
  <DropdownMenu>
    {#snippet trigger()}More{/snippet}
    <DropdownMenuItem onclick={() => onlog('item')}>Archive</DropdownMenuItem>
    <a href="#open" role="menuitem">Open</a>
  </DropdownMenu>
</div>
