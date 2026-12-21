<script lang="ts">
  /**
   * The content and its companion `<aside>` in AppForm and AppSettings (internal; styles in
   * `aside-split.css`). The host passes its own aside class and default landmark name.
   */
  import './aside-split.css';
  import type { Snippet } from 'svelte';
  import { scrollFocusable } from '../actions/scroll-focusable.js';
  import { asideColumn, asideTop, type PageAsideProps } from '../utils/aside.js';

  interface Props extends Omit<PageAsideProps, 'aside'> {
    aside: Snippet;
    asideClass: string;
    defaultLabel: string;
    children: Snippet;
  }

  let { aside, asideLabel, asideWidth, asideKind, stickyOffset, contentReady = true, asideClass, defaultLabel, children }: Props = $props();
</script>

<div
  class="ca-x-aside-split"
  style:--ca-aside-width={asideColumn(asideKind, asideWidth)}
  style:--ca-aside-top={asideTop(stickyOffset)}
  data-aside-bounded={stickyOffset !== undefined ? '' : undefined}
  data-aside-wait={contentReady ? undefined : ''}
>
  {@render children()}
  <aside class={asideClass} aria-label={asideLabel ?? defaultLabel} {@attach scrollFocusable()}>{@render aside()}</aside>
</div>
