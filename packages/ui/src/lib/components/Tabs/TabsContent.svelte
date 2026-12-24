<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { getTabsContext, idKey } from './tabs-context.js';

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'id' | 'aria-labelledby' | 'tabindex' | 'hidden'> {
    value: string;
    class?: string;
    children?: Snippet;
  }

  let { value, class: className = '', children, ...rest }: Props = $props();

  const tabs = getTabsContext();
  const active = $derived(tabs.value === value);

  // Tell the trigger this panel exists, so it only points aria-controls at real panels.
  $effect(() => tabs.registerPanel(value));
</script>

<div {...rest}
  role="tabpanel"
  id={tabs.ids.item('panel', idKey(value))}
  aria-labelledby={tabs.ids.item('tab', idKey(value))}
  tabindex="0"
  hidden={!active}
  data-state={active ? 'active' : 'inactive'}
  data-value={value}
  data-orientation={tabs.orientation}
  class="ca-tabs-content {className}"
>
  {@render children?.()}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-tabs-content) {
      flex: 1;
      --ca-focus-offset: var(--ca-border-width-focus);
    }
}
</style>
