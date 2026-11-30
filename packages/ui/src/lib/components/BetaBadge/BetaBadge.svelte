<script lang="ts">
  /**
   * BetaBadge: the "this feature is new or unfinished" pill. A Badge (`tone="info"`, `subtle`) whose label
   * comes from the catalog ("Beta"); pass `label` for another word ("Preview", "Early access").
   *
   *   <h2>Reports <BetaBadge /></h2>
   */
  import type { ComponentProps } from 'svelte';
  import Badge from '../Badge/Badge.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { betaBadge } from '../../i18n/groups/betaBadge.js';
  const t = useMessages(betaBadge);

  interface Props extends Omit<ComponentProps<typeof Badge>, 'count' | 'dot' | 'color' | 'children' | 'max' | 'subtle'> {
    /** Translucent tint (default) or a solid fill. */
    subtle?: boolean;
    /** The pill text. Default: "Beta" from the i18n catalog. */
    label?: string;
  }

  let { label, tone = 'info', subtle = true, ...rest }: Props = $props();
</script>

<Badge {...rest} {tone} {subtle}>{label ?? t().betaBadge.label}</Badge>
