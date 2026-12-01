<script lang="ts" module>
  import type { IconComponent } from '../../types.js';

  /** One action of an `ActionBar`: an icon button on the bar, a labelled row in the "More actions" menu. */
  export interface ActionBarItem {
    id: string;
    /** Name of the icon button and text of its menu row. */
    label: string;
    icon: IconComponent;
    onclick: () => void;
    /** Stays on the bar as long as anything can: the others leave first, from the end. */
    pinned?: boolean;
  }
</script>

<script lang="ts">
  // Opt-in controls row that fits its room: as many icon buttons as fit, the rest in a trailing "More actions"
  // menu, one render path for the same actions. Put it in `mobileHeaderActions` (390px phone, six tools) or in
  // `TopNav`'s `actions`. It measures a hidden copy of every button, so the split depends on the room only.
  import type { HTMLAttributes } from 'svelte/elements';
  import { Ellipsis } from '@lucide/svelte';
  import { onMount, tick, type Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { shellBar } from '../../i18n/groups/shellBar.js';
  import IconButton from '../Button/IconButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import { readRuler, splitTopNav } from './top-split.js';
  const t = useMessages(shellBar);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
    actions: ActionBarItem[];
    /** Controls that never collapse and sit after the actions (an avatar, an account menu). */
    fixed?: Snippet;
    class?: string;
  }

  let { actions, fixed, class: className = '', ...rest }: Props = $props();

  let slot = $state<HTMLElement | null>(null);
  let ruler = $state<HTMLElement | null>(null);
  let read = $state<ReturnType<typeof readRuler>>(null);
  const split = $derived(
    read && read.widths.length === actions.length
      ? splitTopNav(actions.map((a) => ({ primary: a.pinned })), read.widths, read.room, read.moreWidth, -1, read.gap)
      : splitTopNav(actions.map((a) => ({ primary: a.pinned })), null, 0, 0, -1, 0)
  );

  function measure() {
    if (slot && ruler) read = readRuler(slot, ruler, actions.length) ?? read;
  }
  onMount(() => {
    const ro = new ResizeObserver(measure);
    if (slot) ro.observe(slot);
    if (ruler) ro.observe(ruler);
    return () => ro.disconnect();
  });
  $effect(() => {
    void actions.length;
    tick().then(measure);
  });
</script>

<div {...rest} class="ca-action-bar {className}">
  <div class="ca-action-bar__slot" bind:this={slot}>
    <ul class="ca-action-bar__list" role="list">
      {#each split.shown as i (actions[i].id)}
        {@const a = actions[i]}
        <li>
          <IconButton variant="ghost" size="sm" aria-label={a.label} onclick={a.onclick}><a.icon size={18} /></IconButton>
        </li>
      {/each}
      {#if split.rest.length}
        <li>
          <DropdownMenu align="end">
            {#snippet triggerChild(props)}
              <IconButton variant="ghost" size="sm" aria-label={t().shellBar.moreActions} {...props}><Ellipsis size={18} /></IconButton>
            {/snippet}
            {#each split.rest as i (actions[i].id)}
              {@const a = actions[i]}
              <DropdownMenuItem onclick={a.onclick}>
                {#snippet icon()}<a.icon size={16} />{/snippet}
                {a.label}
              </DropdownMenuItem>
            {/each}
          </DropdownMenu>
        </li>
      {/if}
    </ul>
    <!-- Never visible, never in the tab order: every button and the More button at their natural width. -->
    <ul class="ca-action-bar__ruler" aria-hidden="true" inert bind:this={ruler}>
      {#each actions as a (a.id)}
        <li><IconButton variant="ghost" size="sm" aria-label={a.label} tabindex={-1}><a.icon size={18} /></IconButton></li>
      {/each}
      <li><IconButton variant="ghost" size="sm" aria-label={t().shellBar.moreActions} tabindex={-1}><Ellipsis size={18} /></IconButton></li>
    </ul>
  </div>
  {#if fixed}<div class="ca-action-bar__fixed">{@render fixed()}</div>{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-action-bar {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--ca-space-1);
      min-width: 0;
    }
    /* Takes what the fixed controls leave; `flex: 1 1 0` so its width never depends on its own content. */
    .ca-action-bar__slot {
      position: relative;
      flex: 1 1 0;
      min-width: 0;
      /* Clips what does not fit but not the focus ring of the buttons that do. */
      overflow: clip;
      overflow-clip-margin: var(--ca-space-1);
    }
    .ca-action-bar__list,
    .ca-action-bar__ruler {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--ca-space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ca-action-bar__ruler {
      position: absolute;
      inset-block-start: 0;
      inset-inline-start: 0;
      inline-size: max-content;
      visibility: hidden;
      pointer-events: none;
    }
    .ca-action-bar__fixed {
      display: flex;
      align-items: center;
      flex: none;
    }
}
</style>
