<script lang="ts">
  import { Search } from '@lucide/svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { commandPalette } from '../../i18n/groups/commandPalette.js';
  import Kbd from '../Kbd/Kbd.svelte';

  /**
   * The visible way into a `CommandPalette` (#1179): a "Search" button with the platform shortcut, for the rail,
   * a header or the mobile top bar, where Mod+K does not exist. In the 52px rail it is the icon only, with the same
   * name. Open the palette from `onclick`
   * (`<CommandPaletteTrigger onclick={() => (open = true)} />`). Other attributes go to the `<button>`.
   */
  interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'type'> {
    /** Visible label, also the accessible name. Defaults to the catalog's "Search". */
    label?: string;
    class?: string;
  }

  let { label, class: className = '', ...rest }: Props = $props();
  const t = useMessages(commandPalette);
  // Named by reference: in the rail the label is not drawn, and a reference still reads it.
  const id = $props.id();

  // After mount: the server cannot know the platform, and a guess would flip the keycap during hydration.
  let mac = $state(false);
  $effect(() => {
    mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  });
</script>

<button
  aria-labelledby={rest['aria-label'] ? undefined : id}
  {...rest}
  type="button"
  class="ca-cmd-trigger {className}"
  aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}
>
  <Search size={14} aria-hidden="true" />
  <span class="ca-cmd-trigger__label" {id}>{label ?? t().commandPalette.trigger}</span>
  <Kbd class="ca-cmd-trigger__kbd" aria-hidden="true">{mac ? '⌘K' : 'Ctrl K'}</Kbd>
</button>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-cmd-trigger {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-2);
      min-height: var(--ca-control-height-sm);
      padding: 0 var(--ca-space-2) 0 var(--ca-space-3);
      border-radius: var(--ca-radius-control);
      border: var(--ca-border-width) solid var(--ca-outline-control);
      background: var(--ca-surface-raised);
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-body2);
      white-space: nowrap;
    }

    .ca-cmd-trigger:hover {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }

    .ca-cmd-trigger__label {
      flex: 1;
      text-align: start;
    }

    /* Across the sidebar or a panel; in the rail, the icon alone. */
    :global(:is(.ca-sidenav__top, .ca-panel)) .ca-cmd-trigger { width: 100%; }
    :global(.ca-rail__top) .ca-cmd-trigger {
      justify-content: center;
      width: var(--ca-control-height);
      min-height: var(--ca-control-height);
      padding: 0;
    }
    :global(.ca-rail__top) .ca-cmd-trigger > :global(:not(svg)) { display: none; }

    /* No keyboard on a touch screen: the keycap would promise a shortcut nobody can press. */
    @media (pointer: coarse) {
      .ca-cmd-trigger {
        min-height: var(--ca-touch-target);
      }
      :global(.ca-cmd-trigger__kbd) {
        display: none;
      }
    }
}
</style>
