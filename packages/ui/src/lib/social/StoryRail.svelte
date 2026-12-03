<script lang="ts" module>
  export interface StoryAuthor {
    id: string | number;
    /** Shown under the avatar and spoken as its name. */
    name: string;
    /** Photo URL; the initials show without it. */
    src?: string;
    /** `true` once every story of this author was watched: the ring turns quiet. */
    seen?: boolean;
  }
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import Avatar from '../components/Avatar/Avatar.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stories } from '../i18n/groups/stories.js';
  const t = useMessages(stories);

  /**
   * StoryRail: a scrolling row of avatars with a ring, one button per author. The ring is brand-coloured
   * while there is something new and quiet once it was seen. It only opens things: `onselect` gets the
   * author and its index, and a `StoryViewer` shows the stories.
   *
   * <StoryRail items={authors} onselect={(a, i) => (open = true)} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onselect'> {
    items: StoryAuthor[];
    onselect?: (item: StoryAuthor, index: number) => void;
    /** Accessible name of the row. Default "Stories". */
    label?: string;
    class?: string;
  }

  let { items, onselect, label, class: className = '', ...rest }: Props = $props();
</script>

<div {...rest} class="ca-story-rail {className}" role="list" aria-label={label ?? t().stories.rail}>
  {#each items as item, i (item.id)}
    <div role="listitem" class="ca-story-rail__cell">
      <button
        type="button"
        class="ca-story-rail__item"
        data-seen={item.seen ? '' : undefined}
        onclick={() => onselect?.(item, i)}
      >
        <span class="ca-story-rail__ring">
          <Avatar src={item.src} alt={item.name} size="lg" decorative />
        </span>
        <span class="ca-story-rail__name">{item.name}</span>
        <span class="ca-sr-only">{item.seen ? t().stories.seen : t().stories.unseen}</span>
      </button>
    </div>
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-story-rail) {
    display: flex;
    gap: var(--ca-space-3);
    overflow-x: auto;
    padding: var(--ca-space-1) var(--ca-space-1) var(--ca-space-2);
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }
  :global(.ca-story-rail__cell) {
    flex: none;
    scroll-snap-align: start;
  }
  :global(.ca-story-rail__item) {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--ca-space-1);
    inline-size: calc(var(--ca-touch-target) * 1.6);
    min-block-size: var(--ca-touch-target);
    padding: 0;
    border: 0;
    background: none;
    color: var(--ca-text-primary);
    font: inherit;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  /* The ring is a padded disc: brand while new, a hairline once seen. */
  :global(.ca-story-rail__ring) {
    display: grid;
    place-items: center;
    padding: var(--ca-space-1);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-brand-main);
    box-shadow: 0 0 0 var(--ca-space-0-5) var(--ca-surface-base) inset;
  }
  :global(.ca-story-rail__ring > .ca-avatar) {
    box-shadow: 0 0 0 var(--ca-space-0-5) var(--ca-surface-base);
  }
  :global(.ca-story-rail__item[data-seen] .ca-story-rail__ring) {
    background: var(--ca-outline-strong);
  }
  :global(.ca-story-rail__name) {
    max-inline-size: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
  }
  @media (forced-colors: active) {
    :global(.ca-story-rail__ring) { border: var(--ca-border-width-strong) solid CanvasText; background: Canvas; }
    :global(.ca-story-rail__item[data-seen] .ca-story-rail__ring) { border-style: dotted; }
  }
}
</style>
