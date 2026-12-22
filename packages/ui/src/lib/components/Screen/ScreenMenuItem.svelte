<script lang="ts">
  // One `ScreenAction` as an item of a Screen's menu, in the header or in the shell's bar.
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import type { ScreenAction } from './Screen.svelte';

  let { action, variant, invoke }: { action: ScreenAction; variant?: 'destructive'; invoke: (a: ScreenAction) => void } = $props();
</script>

{#snippet icon()}{#if action.icon}{@const Icon = action.icon}<Icon size={16} />{/if}{/snippet}
<DropdownMenuItem {variant} icon={action.icon ? icon : undefined} disabled={action.disabled} onclick={() => invoke(action)}>{action.label}</DropdownMenuItem>
