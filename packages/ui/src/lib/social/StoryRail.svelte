<script lang="ts" module>
  export interface StoryAuthor {
    id: string | number;
    /** Shown under the avatar and spoken as its name. */
    name: string;
    /** Photo URL; the initials show without it. */
    src?: string;
    /** `true` once every story of this author was watched: the ring turns quiet. */
    seen?: boolean;
    /** Why it is highlighted: the colour of the ring. Without a `badge`, a word for it is part of the name. */
    tone?: 'info' | 'success' | 'warning' | 'danger';
    /** A short label on the ring's corner ("Live"), read after the name. */
    badge?: string;
    /** The cell is a link there, and `onselect` is not called. */
    href?: string;
    /** An invitation, not an author ("Add yours"): a dashed ring, a plus without `src`, nothing about stories. */
    ring?: 'dashed';
  }
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { Plus } from '@lucide/svelte';
  import Avatar from '../components/Avatar/Avatar.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { stories } from '../i18n/groups/stories.js';
  const t = useMessages(stories);

  /**
   * StoryRail: a scrolling row of avatars with a ring, one button (or link, with `href`) per author. The ring is brand-coloured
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
      <svelte:element
        this={item.href ? 'a' : 'button'}
        {...item.href ? { href: item.href } : { type: 'button', onclick: () => onselect?.(item, i) }}
        class="ca-story-rail__item"
        data-seen={item.seen ? '' : undefined}
        data-tone={item.tone}
        data-ring={item.ring}
      >
        <span class="ca-story-rail__ring">
          {#if item.ring && !item.src}
            <span class="ca-story-rail__add" aria-hidden="true"><Plus /></span>
          {:else}
            <Avatar src={item.src} alt={item.name} size="lg" decorative />
          {/if}
        </span>
        <span class="ca-story-rail__name">{item.name}</span>
        {#if item.badge}<span class="ca-story-rail__badge">{item.badge}</span>{/if}
        {#if !item.ring}
          {@const words = t().stories}
          <span class="ca-sr-only">
            {!item.badge && Object.hasOwn(words, item.tone!) ? `${words[item.tone!]} ` : ''}{item.seen ? words.seen : words.unseen}
          </span>
        {/if}
      </svelte:element>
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
    text-decoration: none;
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
  :global(.ca-story-rail__item[data-tone]) { --ca-story-rail-tone: var(--ca-semantic-info); }
  :global(.ca-story-rail__item[data-tone='success']) { --ca-story-rail-tone: var(--ca-semantic-success); }
  :global(.ca-story-rail__item[data-tone='warning']) { --ca-story-rail-tone: var(--ca-semantic-warning); }
  :global(.ca-story-rail__item[data-tone='danger']) { --ca-story-rail-tone: var(--ca-semantic-error); }
  :global(.ca-story-rail__item[data-tone] .ca-story-rail__ring) { background: var(--ca-story-rail-tone); }
  /* Same box as an avatar in its ring, with a dashed line in place of the colour. */
  :global(.ca-story-rail__item[data-ring='dashed'] .ca-story-rail__ring) {
    border: var(--ca-border-width-strong) dashed var(--ca-outline-strong);
    padding: calc(var(--ca-space-1) - var(--ca-border-width-strong));
    background: none;
    box-shadow: none;
  }
  :global(.ca-story-rail__add) {
    display: grid;
    place-items: center;
    --ca-story-rail-add-size: 48px;
    inline-size: var(--ca-story-rail-add-size);
    aspect-ratio: 1;
  }
  /* Over the ring's lower corner; in the DOM after the name, so it is read after it. Takes no height. */
  :global(.ca-story-rail__badge) {
    --ca-story-rail-badge-height: var(--ca-space-4);
    position: relative;
    align-self: flex-end;
    box-sizing: border-box;
    max-inline-size: 100%;
    block-size: var(--ca-story-rail-badge-height);
    margin-block-start: calc(-1 * (var(--ca-story-rail-badge-height) + var(--ca-space-1)));
    padding-inline: var(--ca-space-1);
    overflow: hidden;
    border: var(--ca-border-width) solid var(--ca-story-rail-tone, var(--ca-brand-main));
    border-radius: var(--ca-radius-pill);
    background: var(--ca-surface-base);
    color: var(--ca-text-primary);
    font-size: var(--ca-font-size-caption);
    line-height: var(--ca-line-height-tight);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  :global(.ca-story-rail__name) {
    order: 1;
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
    /* Colour is gone here: a tone is a double line, an invitation a dashed one. */
    :global(.ca-story-rail__item[data-tone] .ca-story-rail__ring) { border: calc(var(--ca-border-width-strong) * 2) double CanvasText; }
    :global(.ca-story-rail__item[data-ring='dashed'] .ca-story-rail__ring) { border-style: dashed; }
  }
}
</style>
