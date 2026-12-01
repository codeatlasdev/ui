<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Divider from '../Divider/Divider.svelte';

  /** Other attributes go to the root `<Divider>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof Divider>, 'orientation' | 'class'> {
    class?: string;
  }

  let { class: className = '', ...rest }: Props = $props();
</script>

<Divider {...rest} orientation="vertical" class="ca-scroll-row-divider {className}" />

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* A hairline between two groups: as tall as the row's items, never shrinking. */
    :global(.ca-divider.ca-scroll-row-divider) {
      flex-shrink: 0;
      height: var(--ca-scroll-row-h, var(--ca-space-7));
      margin-inline: var(--ca-space-1);
    }
}
</style>
