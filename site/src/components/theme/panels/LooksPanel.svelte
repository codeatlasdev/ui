<script lang="ts">
  import { type Look, LOOKS } from '../looks';
  import { encodeState, type StudioState } from '../studio-state';

  interface Props {
    theme: StudioState;
    onpick: (next: StudioState) => void;
  }
  let { theme, onpick }: Props = $props();

  const code = $derived(encodeState(theme));
  const isCurrent = (l: Look) => encodeState(l.state as StudioState) === code;
</script>

<ul class="ts-looks" aria-label="Looks">
  {#each LOOKS as look (look.id)}
    <li class="ts-cell">
      <button
        type="button"
        class="ts-card"
        aria-pressed={isCurrent(look)}
        onclick={() => onpick(look.state as StudioState)}
      >
        <span class="ts-swatches" aria-hidden="true">
          {#each look.swatch as c, i (i)}
            <span class="ts-swatch" style="--ts-c:{c}"></span>
          {/each}
        </span>
        <span class="ts-name">{look.label}</span>
      </button>
    </li>
  {/each}
</ul>

<style>
  .ts-looks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
    gap: var(--ca-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .ts-cell { display: flex; min-width: 0; }
  .ts-card {
    flex: 1;
    display: grid;
    gap: var(--ca-space-1);
    min-width: 0;
    padding: var(--ca-space-1);
    border: 0;
    border-radius: var(--ca-radius-md);
    background: transparent;
    color: var(--ca-text-primary);
    font: inherit;
    font-size: var(--ca-font-size-body2);
    transition: transform var(--ca-duration-fast) var(--ca-ease-standard);
  }
  .ts-card:active { transform: scale(0.96); }
  /* The same mark as a chosen tile (shell/Tiles.svelte): an ink fill and a bold name. */
  .ts-card[aria-pressed='true'] {
    background: var(--ca-text-primary);
    color: var(--ca-surface-base);
    font-weight: var(--ca-font-weight-bold);
  }
  @media (forced-colors: active) {
    .ts-card[aria-pressed='true'] {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
  .ts-card:focus-visible {
    outline: var(--ca-border-width-focus) solid var(--ca-focus-ring);
    outline-offset: var(--ca-focus-ring-offset);
  }
  .ts-swatches {
    display: grid;
    grid-template-columns: 2fr repeat(3, 1fr);
    block-size: var(--ca-space-10);
    border-radius: var(--ca-radius-sm);
    overflow: hidden;
  }
  .ts-swatch { background: var(--ts-c); }
  .ts-name { overflow-wrap: anywhere; }
</style>
