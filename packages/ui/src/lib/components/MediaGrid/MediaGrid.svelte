<script lang="ts" module>
  export interface MediaGridItem {
    /** `image` (default), `video` or `document`. */
    type?: 'image' | 'video' | 'document';
    /** Full-size media, or the file to open for a document. */
    src: string;
    /** Smaller image shown in the tile. Defaults to `src` (images) or `poster` (videos). */
    thumb?: string;
    /** Image description. Also names the tile and the gallery dialog. */
    alt?: string;
    /** File or video name. Preferred over `alt` for the tile name. */
    title?: string;
    /** Gallery caption. */
    caption?: string;
    /** Secondary gallery line, e.g. sender and time. */
    meta?: string;
    /** Video length shown on the tile, already formatted (e.g. `0:42`). */
    duration?: string;
    /** Video poster, shown in the tile and the gallery. */
    poster?: string;
    /** Original file to download when it differs from `src`. */
    download?: string;
    /** File size shown on a document tile, already formatted (e.g. `2 MB`). */
    size?: string;
  }
</script>

<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import { FileText, ImageOff, Play } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import './media-grid.css';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { mediaGrid } from '../../i18n/groups/mediaGrid.js';
  import Lightbox, { type LightboxItem } from '../Lightbox/Lightbox.svelte';
  import Skeleton from '../Skeleton/Skeleton.svelte';
  const t = useMessages(mediaGrid);

  /**
   * MediaGrid: the media tiles of a chat message (images, videos, documents).
   *
   * Images and videos open a Lightbox gallery at the tapped tile. Documents are plain download
   * links and are not part of the gallery. When there are more items than `maxVisible`, the last
   * visible tile shows "+N more" and opens the gallery at that item. Every tile reserves its box
   * up front (fixed aspect ratio), shows a Skeleton until its image loads and a "Could not load"
   * state when it fails, so the layout never shifts. A video with no `thumb` or `poster` has nothing
   * to load: it is a neutral tile with the play badge, and still opens.
   *
   * Usage:
   *   <MediaGrid items={[{ src: full, thumb, alt: 'Beach' }, { type: 'document', src: pdf, title: 'Report.pdf', size: '2 MB' }]} />
   */
  interface Props {
    /** Tiles, in order. */
    items: MediaGridItem[];
    /** Tiles shown before the "+N more" overlay takes over the last one. */
    maxVisible?: number;
    /** Column count. Default: by item count (1, 2, or 2 with a wide first tile for exactly 3). */
    columns?: 1 | 2 | 3;
    /** `lightbox` (default): `caption` and `meta` are read in the gallery. `below`: also under each tile. */
    caption?: 'lightbox' | 'below';
    /** Buttons under each tile (remove, download). Outside the button that opens it, so always there on touch. */
    actions?: Snippet<[MediaGridItem, number]>;
    /** Accessible name of the group. Defaults to the localised "Media". */
    label?: string;
    /** Called when a tile is activated (before the gallery opens). */
    onopen?: (index: number, item: MediaGridItem) => void;
    /** Called instead of the default `<a download>` when the user taps Download in the gallery. */
    ondownload?: (item: LightboxItem, index: number) => void;
    class?: string;
  }

  let {
    items,
    maxVisible = 4,
    columns,
    caption = 'lightbox',
    actions,
    label,
    onopen,
    ondownload,
    class: className = '',
  }: Props = $props();

  const kind = (item: MediaGridItem) => item.type ?? 'image';

  const visible = $derived(items.slice(0, Math.max(1, maxVisible)));
  const rest = $derived(items.length - visible.length);
  const cols = $derived(columns ?? (visible.length === 1 ? 1 : 2));
  const wideFirst = $derived(columns === undefined && visible.length === 3);
  const under = $derived(caption === 'below' || !!actions);

  /** Gallery entries: everything except documents, with each item's original index. */
  const gallery = $derived(
    items.flatMap((item, at) =>
      kind(item) === 'document'
        ? []
        : [
            {
              at,
              item: {
                type: kind(item) as 'image' | 'video',
                src: item.src,
                alt: item.title ?? item.alt,
                caption: item.caption,
                meta: item.meta,
                poster: item.poster ?? item.thumb,
                download: item.download,
              } satisfies LightboxItem,
            },
          ]
    )
  );
  const lightboxItems = $derived(gallery.map((g) => g.item));

  let open = $state(false);
  let index = $state(0);

  /** `loading` until the image fires load; `failed` after an error. Keyed by tile index. */
  let status = $state<Record<number, 'loaded' | 'failed'>>({});

  function thumbOf(item: MediaGridItem) {
    return kind(item) === 'video' ? (item.thumb ?? item.poster) : (item.thumb ?? item.src);
  }

  function nameOf(item: MediaGridItem) {
    const type = kind(item);
    return item.title || item.alt || (type === 'video' ? t().mediaGrid.video : type === 'document' ? t().mediaGrid.document : t().mediaGrid.image);
  }

  /** Images that finished before hydration never fire `load` again. */
  function settle(i: number) {
    return (img: HTMLImageElement) => {
      if (img.complete) {
        if (img.naturalWidth > 0) status[i] = 'loaded';
        else status[i] = 'failed';
      }
    };
  }

  /** Accessible name = "Open {name}, n of total" plus any visible tile text (WCAG 2.5.3). */
  function labelOf(item: MediaGridItem, i: number, overflow: boolean) {
    const visibleText = [
      kind(item) === 'video' ? item.duration : undefined,
      overflow ? t().mediaGrid.moreCount(rest) : undefined,
      status[i] === 'failed' ? t().mediaGrid.failed : undefined,
    ].filter(Boolean);
    return [t().mediaGrid.open(nameOf(item), i + 1, items.length), ...visibleText].join('. ');
  }
  function activate(i: number, item: MediaGridItem) {
    onopen?.(i, item);
    if (kind(item) === 'document') return;
    const at = gallery.findIndex((g) => g.at === i);
    if (at < 0) return;
    index = at;
    open = true;
  }
</script>

<div
  class="ca-media-grid {className}"
  role="group"
  aria-label={label ?? t().mediaGrid.label}
>
  <div
    class={['ca-media-grid__grid', {
      'ca-media-grid__grid--single': visible.length === 1, 'ca-media-grid__grid--wide': wideFirst,
    }]}
    style="--ca-media-grid-cols:{cols}"
  >
    {#each visible as item, i (i)}
      {@const type = kind(item)}
      {@const thumb = thumbOf(item)}
      {@const state = status[i]}
      {@const stillless = type === 'video' && !thumb}
      {@const overflow = rest > 0 && i === visible.length - 1}
      {#snippet body()}
        {#if type === 'document'}
          <span class="ca-media-grid__doc">
            <FileText size={28} stroke-width={1.75} aria-hidden="true" />
            <span class="ca-media-grid__doc-title">{item.title ?? nameOf(item)}</span>
            {#if item.size}<span class="ca-media-grid__doc-size">{item.size}</span>{/if}
          </span>
        {:else}
          {#if state !== 'failed' && thumb}
            <img
              class={['ca-media-grid__img', { 'ca-media-grid__img--hidden': state !== 'loaded' }]}
              src={thumb}
              alt=""
              loading="lazy"
              decoding="async"
              draggable="false"
              {@attach settle(i)}
              onload={() => (status[i] = 'loaded')}
              onerror={() => (status[i] = 'failed')}
            />
          {/if}
          {#if !state && thumb}
            <Skeleton variant="rectangular" class="ca-media-grid__skeleton" />
          {/if}
          {#if state === 'failed' || (!thumb && !stillless)}
            <span class="ca-media-grid__failed">
              <ImageOff size={24} stroke-width={1.75} aria-hidden="true" />
              <span>{t().mediaGrid.failed}</span>
            </span>
          {/if}
          {#if type === 'video'}
            <span class="ca-media-grid__play" aria-hidden="true"><Play size={20} stroke-width={2} fill="currentColor" /></span>
            {#if item.duration}<span class="ca-media-grid__duration">{item.duration}</span>{/if}
          {/if}
          {#if overflow}
            <span class="ca-media-grid__more">{t().mediaGrid.moreCount(rest)}</span>
          {/if}
        {/if}
      {/snippet}
      {#snippet tile()}
        {#if type === 'document'}
          <a
            class="ca-media-grid__tile ca-media-grid__tile--document"
            href={linkUrl(item.download ?? item.src)}
            download
            aria-label={t().mediaGrid.open(nameOf(item), i + 1, items.length)}
            onclick={() => onopen?.(i, item)}
          >
            {@render body()}
          </a>
        {:else}
          <button
            type="button"
            class="ca-media-grid__tile ca-media-grid__tile--{type}"
            data-loaded={state === 'loaded' || stillless}
            data-state={state ?? (stillless ? 'loaded' : 'loading')}
            aria-label={labelOf(item, i, overflow)}
            disabled={type === 'image' && (state === 'failed' || !thumb)}
            onclick={() => activate(i, item)}
          >
            {@render body()}
          </button>
        {/if}
      {/snippet}
      {#if under}
        <div class="ca-media-grid__cell">
          {@render tile()}
          <div class="ca-media-grid__foot">
            {#if caption === 'below' && (item.caption || item.meta)}
              <span class="ca-media-grid__text">
                {#if item.caption}<span class="ca-media-grid__caption">{item.caption}</span>{/if}
                {#if item.meta}<span class="ca-media-grid__meta">{item.meta}</span>{/if}
              </span>
            {/if}
            {#if actions}<span class="ca-media-grid__actions">{@render actions(item, i)}</span>{/if}
          </div>
        </div>
      {:else}
        {@render tile()}
      {/if}
    {/each}
  </div>
</div>

{#if lightboxItems.length}
  <Lightbox bind:open bind:index items={lightboxItems} {ondownload} />
{/if}
