<script lang="ts">
  /**
   * A block of a page split into its content and a companion `<aside>`: beside it, and sticky, once the block is
   * 64rem wide; after it below that. For a region under a toolbar, tabs or a stepper, inside a `PageShell` and far
   * from the component that owns it. For the whole page use `PageShell aside`. The page scrolls, not the split.
   */
  import './aside-split.css';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  import { asideSplit } from '../../i18n/groups/asideSplit.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { asideColumn, asideTop, type PageAsideProps } from '../../utils/aside.js';
  const t = useMessages(asideSplit);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>, Omit<PageAsideProps, 'aside'> {
    /** The companion column (a preview, the properties of a record, help). Rendered as `<aside>`. */
    aside: Snippet;
    /** Extra classes on the `<aside>`. */
    asideClass?: string;
    class?: string;
    /** The content: a column with the page's gap between its blocks. */
    children: Snippet;
  }

  let { aside, asideLabel, asideWidth, asideKind, stickyOffset, contentReady = true, asideClass, class: className, children, ...rest }: Props = $props();
</script>

<div {...rest} class={['ca-aside-split', className]}>
  <div
    class="ca-aside-split__grid"
    style:--ca-aside-width={asideColumn(asideKind, asideWidth)}
    style:--ca-aside-top={asideTop(stickyOffset)}
    data-aside-bounded={stickyOffset !== undefined ? '' : undefined}
    data-aside-wait={contentReady ? undefined : ''}
  >
    <div class="ca-aside-split__main">{@render children()}</div>
    <aside class={['ca-aside-split__aside', asideClass]} aria-label={asideLabel ?? t().asideSplit.aside} {@attach scrollFocusable()}>{@render aside()}</aside>
  </div>
</div>
