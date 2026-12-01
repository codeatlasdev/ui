<script lang="ts">
  import type { HTMLLiAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { Folder } from '@lucide/svelte';
  import RailIcon from './RailIcon.svelte';

  /**
   * RailGroup: a folder of rail tiles. Closed it is one tile (the folder, with the mentions of everything inside);
   * open it lists its tiles under it. Put `RailIcon`s inside; it goes in the same `<ul>` as them.
   */
  interface Props extends Omit<HTMLLiAttributes, 'children' | 'class'> {
    /** Name of the folder ("Work"). */
    label: string;
    /** Bindable. Whether the folder shows its tiles. @default false */
    open?: boolean;
    /** Mentions inside, drawn on the folder while it is closed. */
    badge?: number;
    /** Something new inside, shown as the folder's unread dot. */
    unread?: boolean;
    /** The folder's picture; a folder icon by default. */
    icon?: Snippet;
    children: Snippet;
    class?: string;
  }
  let { label, open = $bindable(false), badge, unread = false, icon, children, class: className = '', ...rest }: Props = $props();

  const uid = $props.id();
  const listId = `${uid}-list`;
</script>

<li {...rest} class="ca-rail-group {className}">
  <ul class="ca-rail-list ca-rail-group__list" id={listId}>
    <RailIcon
      {label}
      shape="square"
      badge={open ? undefined : badge}
      unread={!open && unread}
      aria-expanded={open}
      aria-controls={open ? listId : undefined}
      onclick={() => (open = !open)}
    >
      {#if icon}{@render icon()}{:else}<Folder size={20} stroke-width={1.8} aria-hidden="true" />{/if}
    </RailIcon>
    {#if open}{@render children()}{/if}
  </ul>
</li>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-rail-group {
      width: 100%;
      list-style: none;
    }
    .ca-rail-group__list { gap: var(--ca-space-1-5); }
}
</style>
