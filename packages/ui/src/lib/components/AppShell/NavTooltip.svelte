<script lang="ts">
  // Opt-in: pass `panelItemTooltip={NavTooltip}` to AppShellLayout. A panel or sidebar row with a `description` shows
  // it (and its `shortcut`) on hover and keyboard focus. The label is on the row already and is not repeated.
  import HintTooltip from './HintTooltip.svelte';
  import type { NavTooltipProps } from './types.js';

  let { dock, delay = 400 }: NavTooltipProps = $props();
</script>

<HintTooltip
  {dock}
  {delay}
  offset={16}
  selector=".ca-nav-item__link[data-ca-description]"
  content={(el) => ({ description: el.dataset.caDescription, shortcut: el.dataset.caShortcut })}
/>
