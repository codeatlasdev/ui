<script lang="ts">
  // The choices as icon and word: under the preview on a phone, on top of the rail on a wide screen.
  import { type ToolId, TOOLS } from './tools';

  interface Props {
    tools?: readonly (typeof TOOLS)[number][];
    active: ToolId | null;
    onpick: (tool: ToolId) => void;
    /** Each button opens a sheet (the phone); else it switches the panel below. */
    sheet?: boolean;
  }
  let { tools = TOOLS, active, onpick, sheet = false }: Props = $props();
</script>

<div class="ts-strip">
  {#each tools as tool (tool.id)}
    {@const Icon = tool.icon}
    <button
      type="button"
      class="ts-tool"
      aria-haspopup={sheet ? 'dialog' : undefined}
      aria-expanded={sheet ? active === tool.id : undefined}
      aria-pressed={sheet ? undefined : active === tool.id}
      onclick={() => onpick(tool.id)}
    >
      <Icon size={20} aria-hidden="true" />
      <span>{tool.label}</span>
    </button>
  {/each}
</div>

<style>
  .ts-strip { display: flex; flex-wrap: wrap; column-gap: var(--ca-space-1); }
  .ts-tool {
    display: grid;
    flex: 1 0 auto;
    justify-items: center;
    gap: var(--ca-space-0-5);
    min-width: 0;
    min-block-size: var(--ca-touch-target);
    /* 2px more on top: the icon and word sit optically in the middle. */
    padding: var(--ca-space-1-5) 0 var(--ca-space-1);
    border: 0;
    border-radius: var(--ca-radius-md);
    background: transparent;
    color: var(--ca-text-secondary);
    font: inherit;
    font-size: var(--ca-font-size-caption);
    transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
  }
  /* Large text: one row that scrolls, so the dock leaves the preview in sight. */
  @container ts-dock (max-width: 18rem) {
    .ts-strip { flex-wrap: nowrap; overflow-x: auto; }
  }
  .ts-tool:active { transform: scale(0.94); }
  .ts-tool[aria-expanded='true'],
  .ts-tool[aria-pressed='true'] {
    background: var(--ca-action-hover);
    color: var(--ca-text-primary);
    font-weight: var(--ca-font-weight-semibold);
  }
  .ts-tool:focus-visible {
    outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
    outline-offset: var(--ca-focus-ring-offset);
  }
</style>
