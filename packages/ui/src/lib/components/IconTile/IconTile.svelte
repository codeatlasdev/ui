<script lang="ts">
  /**
   * IconTile: an icon in a tinted square, the colour of a kind of thing. It heads a row, a card or a title where there is
   * no picture: the channel of a payment, the type of a document, a module of the app.
   *
   *   <IconTile icon={QrCode} tone={channelTone.pix} />
   *
   * One colour per kind, the same on every screen: build the map once with `catTones([...])`. A person is an `Avatar`, a
   * product or a place is an `Image`: the tile is for what has no face.
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import type { IconSource } from '../../types.js';
  import type { CatTone } from '../../theme/cat-tones.js';
  import IconSlot from '../IconSlot.svelte';

  /** Other attributes go to the root `<span>`. */
  interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
    icon: IconSource;
    /** `cat-1` to `cat-8` for a kind of thing; `brand` (default); `neutral` when the colour would say nothing. */
    tone?: CatTone | 'brand' | 'neutral';
    /** `sm` 28px (a table row), `md` 40px (a list row, a card), `lg` 56px (the header of a record). */
    size?: 'sm' | 'md' | 'lg';
    /** The solid colour with a contrasting icon, for the one tile that leads the screen. */
    solid?: boolean;
    /** Names the tile when no text beside it does; without it the tile is decorative. */
    label?: string;
    class?: string;
  }

  let { icon, tone = 'brand', size = 'md', solid = false, label, class: className = '', ...rest }: Props = $props();
  const ICON = { sm: 16, md: 20, lg: 28 };
</script>

<span
  {...rest}
  class={['ca-icon-tile', className]}
  data-tone={tone}
  data-size={size}
  data-solid={solid ? '' : undefined}
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
><IconSlot {icon} size={ICON[size]} stroke-width={1.75} /></span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-icon-tile {
      --ca-icon-tile-size: var(--ca-space-10);
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: var(--ca-icon-tile-size);
      height: var(--ca-icon-tile-size);
      border-radius: var(--ca-radius-md);
      color: var(--ca-brand-text);
      background: color-mix(in oklab, var(--ca-brand-main) 14%, transparent);
      line-height: 0;
    }
    .ca-icon-tile[data-size='sm'] { --ca-icon-tile-size: var(--ca-space-7); border-radius: var(--ca-radius-sm); }
    .ca-icon-tile[data-size='lg'] { --ca-icon-tile-size: calc(var(--ca-space-unit) * 14); border-radius: var(--ca-radius-lg); }
    .ca-icon-tile[data-tone^='cat-'] { color: var(--ca-cat-text); background: var(--ca-cat-subtle); }
    .ca-icon-tile > :global(svg) { color: inherit; }
    .ca-icon-tile[data-solid] {
      color: var(--ca-brand-contrast);
      background: var(--ca-brand-fill);
    }
    .ca-icon-tile[data-solid][data-tone^='cat-'] { color: var(--ca-cat-contrast); background: var(--ca-cat); }
    .ca-icon-tile[data-tone='neutral'] { color: var(--ca-text-secondary); background: var(--ca-action-hover); }
    @media (forced-colors: active) { .ca-icon-tile { border: var(--ca-border-width) solid CanvasText; } }
}
</style>
