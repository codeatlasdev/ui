<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Card from '../Card/Card.svelte';

  /**
   * SettingGroup: a rounded surface that holds `SettingItem` rows with an inset separator between them,
   * the way a phone's settings screen groups them. Give it a `label` when the group has a heading the
   * rows do not repeat.
   *
   *   <SettingGroup label="Account">
   *     <SettingItem label="Profile" href="/profile">{#snippet icon()}<User />{/snippet}</SettingItem>
   *   </SettingGroup>
   */
  interface Props extends Omit<ComponentProps<typeof Card>, 'flush' | 'padding' | 'title' | 'headerActions' | 'role' | 'aria-label'> {
    /** Accessible name of the group. */
    label?: string;
  }

  let { label, class: className = '', children, ...rest }: Props = $props();
</script>

<Card {...rest} flush role="group" aria-label={label} class="ca-setting-group {className}">
  {@render children?.()}
</Card>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-setting-group) {
      --ca-setting-item-px: var(--ca-space-4);
    }
    :global(.ca-setting-group > .ca-setting-item:not(:first-child) > .ca-setting-item__rule) {
      display: block;
    }
}
</style>
