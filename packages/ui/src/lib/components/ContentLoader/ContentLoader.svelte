<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { spinner } from '../../i18n/groups/spinner.js';
  import ContentLoaderBrand from './ContentLoaderBrand.svelte';
  const t = useMessages(spinner);

  /**
   * ContentLoader: the wait for data, shown with the brand.
   *
   * While `loading`, the region is `aria-busy` and shows nothing for the first `delayMs`, so a fast
   * response never flashes a spinner. Then it shows a brand mark; after `captionAfterMs` (counted from
   * the start of the wait) a "Still loading…" line appears and is announced once. `minHeight` reserves the
   * same box before and after, so the page does not shift when the content arrives (CLS 0).
   *
   * Usage:
   *   <ContentLoader loading={query.isPending} minHeight="16rem">
   *     <Invoices rows={query.data} />
   *   </ContentLoader>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'aria-busy' | 'aria-label' | 'role'> {
    /** The content, rendered (hidden) while loading and shown once `loading` is false. */
    children: Snippet;
    /** True while the data is on its way. */
    loading?: boolean;
    /** Wait this long (ms) before the mark appears; faster loads show nothing. */
    delayMs?: number;
    /** Show the late caption this long (ms) after the wait began. */
    captionAfterMs?: number;
    /** The brand mark. Defaults to a pulsing brand dot. */
    mark?: Snippet;
    /** The late caption. Defaults to a localised "Still loading…". */
    caption?: string;
    /** Accessible name of the busy region. Defaults to a localised "Loading…". */
    label?: string;
    /** Space kept for the wait, any CSS length. The same value applies once loaded. */
    minHeight?: string;
    class?: string;
  }

  let {
    children,
    loading = true,
    delayMs = 300,
    captionAfterMs = 3000,
    mark,
    caption,
    label,
    minHeight,
    class: className = '',
    ...rest
  }: Props = $props();

  let shown = $state(false);

  $effect(() => {
    if (!loading) return;
    const timer = setTimeout(() => (shown = true), delayMs);
    return () => {
      clearTimeout(timer);
      shown = false;
    };
  });
</script>

<div {...rest}
  class="ca-content-loader {className}"
  style:--ca-content-loader-min={minHeight}
  aria-busy={loading ? 'true' : undefined}
  aria-label={loading ? (label ?? t().spinner.label) : undefined}
  role={loading ? 'group' : undefined}
  data-state={loading ? (shown ? 'visible' : 'waiting') : 'ready'}
>
  {#if loading && shown}
    <ContentLoaderBrand captionIn={captionAfterMs - delayMs} {caption} {mark} />
  {/if}
  <div class="ca-content-loader__content" hidden={loading}>{@render children()}</div>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-content-loader {
      display: block;
      min-block-size: var(--ca-content-loader-min, 0);
    }
    .ca-content-loader[data-state='visible'] { display: grid; align-content: center; }
    .ca-content-loader__content[hidden] { display: none; }
}
</style>
