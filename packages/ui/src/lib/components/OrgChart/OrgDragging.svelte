<script lang="ts">
  // Internal: what shows while a card is dragged: the top-level strip and the name at the pointer.
  import { orgChart } from '../../i18n/groups/orgChart.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import type { OrgDrag } from './drag.svelte.js';

  let { drag, name, why }: { drag: OrgDrag; name: (id: string) => string; why: (id: string, to: string | null) => true | string } = $props();
  const t = useMessages(orgChart);
  const answer = $derived(drag.over === undefined ? true : why(drag.id, drag.over));
</script>

<div class="ca-org__top" data-org-top data-drop={drag.over === null ? (answer === true ? 'yes' : 'no') : undefined}>{t().orgChart.dropTop}</div>
<p class="ca-org__ghost" style="--_org-x:{drag.x}px;--_org-y:{drag.y}px">{name(drag.id)}{#if answer !== true}<span class="ca-org__why">{answer}</span>{/if}</p>
