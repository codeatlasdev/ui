<script lang="ts">
  // The actions of a `Screen` in the shell's bar, on a phone: icon buttons, and one menu for the rest. Internal to Screen.
  import { Ellipsis } from '@lucide/svelte';
  import { screen } from '../../i18n/groups/screen.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import Button from '../Button/Button.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuSeparator from '../DropdownMenu/DropdownMenuSeparator.svelte';
  import type { inBar } from './place.js';
  import ScreenMenuItem from './ScreenMenuItem.svelte';
  import type { ScreenAction } from './Screen.svelte';
  import './screen-bar.css';
  const t = useMessages(screen);

  let { placed, destructive, invoke }: {
    placed: ReturnType<typeof inBar>;
    destructive: ScreenAction[];
    invoke: (a: ScreenAction) => void;
  } = $props();

  $effect(() => {
    const bare = placed.menu.find((a) => !a.icon);
    if (bare) devWarn(`screen-action-icon:${bare.id}`, `<Screen> action "${bare.label}" has no icon, so a phone keeps it in the More menu. Pass \`icon\` (from @lucide/svelte) to show it beside the title.`);
  });
</script>

{#each placed.icons as a (a.id)}
  {#snippet leading()}{#if a.icon}{@const Icon = a.icon}<Icon size={20} />{/if}{/snippet}
  <Button class="ca-x-bar-action" variant="ghost" tone="neutral" {leading} aria-label={a.label} disabled={a.disabled} disabledReason={a.disabledReason} onclick={() => invoke(a)} data-ca-action={a.id} />
{/each}
{#if placed.menu.length > 0 || destructive.length > 0}
  <DropdownMenu align="end">
    {#snippet triggerChild(props)}
      {#snippet leading()}<Ellipsis size={20} />{/snippet}
      <Button {...props} class="ca-x-bar-action" variant="ghost" tone="neutral" {leading} aria-label={t().screen.more} />
    {/snippet}
    {#each placed.menu as a (a.id)}<ScreenMenuItem action={a} {invoke} />{/each}
    {#if placed.menu.length > 0 && destructive.length > 0}<DropdownMenuSeparator />{/if}
    {#each destructive as a (a.id)}<ScreenMenuItem action={a} variant="destructive" {invoke} />{/each}
  </DropdownMenu>
{/if}
