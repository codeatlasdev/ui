<script lang="ts" generics="C extends { id: string; label: string; color?: string }">
  /**
   * The stage sheet of the compact Kanban: "Move to" for a card (`current` is the stage it is in, disabled), or the
   * stages tucked behind "+N". Styled by `kanban.css`, which Kanban imports; the bare reset of both comes in here.
   */
  import { safeColor } from '../../utils/safe-color.js';
  import '../bare-button.css';
  import Sheet from '../Sheet/Sheet.svelte';

  let { open = $bindable(false), title, stages, current, count, why, onpick }: {
    open?: boolean;
    title: string;
    stages: C[];
    /** The id of the stage the card being moved is in. */
    current?: string;
    count: (stage: C) => string;
    /** Why the card being moved cannot go to a stage. */
    why?: (stage: C) => string | undefined;
    onpick: (stage: C) => void;
  } = $props();
</script>

<Sheet bind:open {title}>
  <ul class="ca-kanban__picker">
    {#each stages as o (o.id)}
      {@const reason = why?.(o)}
      <li>
        <button type="button" class="ca-kanban__pick ca-x-bare-button" disabled={o.id === current || !!reason} aria-current={o.id === current ? 'true' : undefined} onclick={() => onpick(o)}>
          <span class="ca-kanban__dot" style:--ca-kanban-color={safeColor(o.color, 'Kanban')} aria-hidden="true"></span>
          <span class="ca-kanban__tab-label">{o.label}</span>
          {#if reason}<span class="ca-x-why">{reason}</span>{/if}
          <span class="ca-kanban__count">{count(o)}</span>
        </button>
      </li>
    {/each}
  </ul>
</Sheet>
