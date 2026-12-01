<script lang="ts" module>
  /** One command of the app menu: the same entry the command palette lists. */
  export interface AppMenuCommand {
    id: string;
    label: string;
    /** Platform-neutral spec: `Mod+N`, `Mod+Shift+P`. A hint only: the app binds the key. */
    shortcut?: string;
    disabled?: boolean;
    /** Draw a divider above this command (a new group). */
    separator?: boolean;
  }
</script>

<script lang="ts">
  import { Ellipsis } from '@lucide/svelte';
  import { windowChrome } from '../i18n/groups/windowChrome.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import IconButton from '../components/Button/IconButton.svelte';
  import DropdownMenu from '../components/DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../components/DropdownMenu/DropdownMenuItem.svelte';
  import DropdownMenuSeparator from '../components/DropdownMenu/DropdownMenuSeparator.svelte';
  const t = useMessages(windowChrome);

  /**
   * AppMenu: the `⋯` menu of a window that has no native menubar (#1315). Give it the commands of the
   * old menu, the same list the command palette is built from; each shows its shortcut.
   *
   * <AppMenu commands={commands} onselect={(c) => run(c.id)} />
   */
  interface Props {
    commands: AppMenuCommand[];
    onselect: (command: AppMenuCommand) => void;
    /** Accessible name of the button. Default: the localized "App menu". */
    label?: string;
  }
  let { commands, onselect, label }: Props = $props();
</script>

<DropdownMenu align="end">
  {#snippet triggerChild(props)}
    <IconButton {...props} variant="ghost" tone="neutral" size="sm" aria-label={label ?? t().windowChrome.appMenu}>
      <Ellipsis size={16} aria-hidden="true" />
    </IconButton>
  {/snippet}
  {#each commands as command (command.id)}
    {#if command.separator}<DropdownMenuSeparator />{/if}
    <DropdownMenuItem disabled={command.disabled} shortcut={command.shortcut} onclick={() => onselect(command)}>
      {command.label}
    </DropdownMenuItem>
  {/each}
</DropdownMenu>
