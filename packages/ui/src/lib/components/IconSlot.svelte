<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { IconProps, IconSource } from '../types.js';

  /**
   * Renders an `icon` prop (internal): the icon component (`icon={Send}`) with the component's size and
   * stroke, or a snippet (`{#snippet icon()}<Send size={18} />{/snippet}`) as it is (#1807). Svelte compiles a
   * component to `(anchor, props)` and a snippet to `(anchor)`, in dev and prod, client and server, so the
   * parameter count tells them apart. A component without props compiles to `(anchor)` in prod: rendered as
   * a snippet it gets the same anchor, and it reads no props.
   */
  let { icon, ...props }: IconProps & { icon: IconSource } = $props();
</script>

{#if icon.length < 2}
  {@render (icon as Snippet)()}
{:else}
  {@const Icon = icon as Exclude<IconSource, Snippet>}
  <Icon {...props} />
{/if}
