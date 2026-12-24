<script lang="ts" generics="T">
  // Internal: where a card can go, as a list. The way to move without dragging, for a keyboard and a phone.
  import { orgChart } from '../../i18n/groups/orgChart.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import Dialog from '../Dialog/Dialog.svelte';

  interface Props {
    /** The card being moved; the dialog is open while there is one. */
    id: string | undefined;
    rows: () => { n: { id: string; item: T }; depth: number }[];
    name: (item: T) => string;
    moving: { why: (id: string, to: string | null) => true | string; move: (id: string, to: string | null) => boolean; name: (id: string) => string };
    onmoved: (id: string) => void;
  }

  let { id = $bindable(), rows, name, moving, onmoved }: Props = $props();
  const t = useMessages(orgChart);
  const targets = $derived(
    id === undefined ? [] : [{ to: null as string | null, label: t().orgChart.top, depth: 1 }, ...rows().filter((r) => r.n.id !== id).map((r) => ({ to: r.n.id as string | null, label: name(r.n.item), depth: r.depth }))]
  );

  function pick(to: string | null) {
    const card = id!;
    id = undefined;
    if (moving.move(card, to)) onmoved(card);
  }
</script>

{#if id !== undefined}
  <Dialog open title={t().orgChart.moveTitle(moving.name(id))} size="sm" mobile="sheet" onOpenChange={(now) => !now && (id = undefined)}>
    <ul class="ca-org__targets">
      {#each targets as row (row.to)}
        {@const answer = moving.why(id, row.to)}
        <li style="--_org-depth:{row.depth - 1}">
          <button type="button" class="ca-org__target" aria-disabled={answer !== true || undefined} onclick={() => answer === true && pick(row.to)}>
            <span>{row.label}</span>
            {#if answer !== true}<span class="ca-org__why">{answer}</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  </Dialog>
{/if}
