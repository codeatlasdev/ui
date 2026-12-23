<script lang="ts">
  // Opt-in: pass `railTooltip={RailTooltip}` to AppShellLayout. A styled tooltip for the rail icons, in place of
  // the browser's `title`: the module's full label, its `description` (192px wide) and its `shortcut` as a keycap.
  // The behavior is `HintTooltip`. The accessible name
  // stays the button's `aria-label`; while open the tooltip is its description.
  import HintTooltip from './HintTooltip.svelte';
  import type { RailTooltipProps } from './types.js';

  let { modules, dock, delay = 400 }: RailTooltipProps = $props();

  // The More button of `RailMore` and any other control in the dock have no module behind them.
  function content(el: HTMLElement) {
    const i = el.closest('.ca-rail__more') ? undefined : el.dataset.caI;
    const mod = i === undefined ? undefined : modules[+i];
    return mod && { label: mod.fullLabel ?? mod.label, description: mod.description, shortcut: mod.shortcut };
  }
</script>

<HintTooltip {dock} {delay} selector=".ca-rail__icon" {content} />
