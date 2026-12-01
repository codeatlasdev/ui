<script lang="ts">
  import DndLayer from '../components/DragAndDrop/DndLayer.svelte';
  import type { DndDropEvent } from './dnd.js';
  import { useDnd } from './dnd.svelte.js';

  let { drops = [], home = 4 }: { drops?: DndDropEvent[]; home?: number } = $props();
  const dnd = useDnd();
  const cells = [1, 2, 3, 4, 5, 6];
  // A 3 x 2 grid of day zones: the arrows ask the zone where to go.
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 } as const;
</script>

<DndLayer {dnd} />
<div class="grid">
  {#each cells as n (n)}
    <div
      class="cell"
      role="group"
      aria-label="Day {n}"
      data-testid="day-{n}"
      {@attach dnd.dropzone(() => ({
        id: `d${n}`,
        label: `Day ${n}`,
        onDrop: (e) => drops.push(e),
        navigate: (key) => {
          const to = n + step[key];
          return to >= 1 && to <= 6 ? `d${to}` : undefined;
        },
      }))}
    >
      {#if n === home}
        <button class="chip" {@attach dnd.draggable(() => ({ id: 'ev', label: 'Review', startZone: `d${home}` }))} aria-describedby={dnd.instructionsId}>Review</button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .grid { display: grid; grid-template-columns: repeat(3, 120px); gap: 8px; }
  .cell { height: 80px; border: 1px solid var(--ca-outline-subtle); }
</style>
