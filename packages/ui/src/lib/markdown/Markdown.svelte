<script lang="ts">
  /**
   * Markdown: renders a Markdown source safely, also while it is still streaming in.
   *
   *   <Markdown source={reply} streaming={!done} />
   *
   * The source is parsed to a tree and drawn with Svelte elements and text, never as HTML: a script tag or
   * `<img onerror>` in the source shows as text, an image is dropped (its alt text stays), and a link gets
   * an `href` only for http(s), `mailto:` or a relative path (`javascript:` and `data:` never reach the
   * DOM). A link to another origin opens in a new tab with `rel="noopener noreferrer nofollow"`; the `link`
   * snippet draws each link yourself. Code blocks are
   * `CodeSnippet`s (highlighted when the optional peer `shiki` is installed, with a copy button); in a source with
   * more than 500 of them they are plain `<pre>`s.
   *
   * `streaming` closes what the reply has left open (a code fence, `**bold`, a half-written link), so the
   * page shows the finished shape from the first chunk, and a new chunk redraws only the last block.
   */
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import MarkdownBlock from './MarkdownBlock.svelte';
  import { useOrigin } from './origin.svelte.js';
  import { splitBlocks } from './parse.js';
  import type { MarkdownLink } from './safe.js';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    /** The Markdown text. */
    source: string;
    /** The source is still growing: close open blocks and mark the region busy. */
    streaming?: boolean;
    /** Level of a `#` heading (the page already has its `h1`); deeper ones follow, capped at 6. Default 2. */
    headingStart?: 1 | 2 | 3 | 4 | 5 | 6;
    /** `compact`: smaller headings, tighter spacing. Unset, it is compact inside a chat message, drawer, dialog, sheet or side panel. */
    size?: 'default' | 'compact';
    /** Draws every link instead of the default `<a>`. Its `href` is already safe. */
    link?: Snippet<[MarkdownLink]>;
    class?: string;
  }

  let { source, streaming = false, headingStart = 2, size, link, class: className = '', ...rest }: Props = $props();

  /** Marks that open or close a code block. A copy button and colours for each of thousands is megabytes of HTML. */
  const MAX_FENCES = 1_000;

  const chunks = $derived(splitBlocks(source));
  const plainCode = $derived((source.match(/`{3}|~{3}/g)?.length ?? 0) > MAX_FENCES);
  const origin = useOrigin();
</script>

<div {...rest} class="ca-prose ca-markdown {className}" data-size={size} aria-busy={streaming || undefined}>
  {#each chunks as chunk, i (i)}
    <MarkdownBlock source={chunk} heal={streaming && i === chunks.length - 1} {headingStart} {plainCode} origin={origin()} {link} />
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* A code block is a CodeSnippet: it brings its own top margin, the prose rhythm sets it. */
    .ca-markdown :global(.ca-markdown__code) { margin-block: var(--ca-space-3); }
    .ca-markdown :global(th[data-align='center']), .ca-markdown :global(td[data-align='center']) { text-align: center; }
    .ca-markdown :global(th[data-align='right']), .ca-markdown :global(td[data-align='right']) { text-align: end; }
    .ca-markdown :global(th[data-align='left']), .ca-markdown :global(td[data-align='left']) { text-align: start; }

    .ca-markdown:is([data-size='compact'], :not([data-size]):global(:where(.ca-bubble, .ca-msg-row__body, .ca-drawer, .ca-dialog, .ca-sheet, .ca-surface-panel) *)) { font-size: var(--ca-font-size-body2); line-height: var(--ca-line-height-prose); }
    .ca-markdown:is([data-size='compact'], :not([data-size]):global(:where(.ca-bubble, .ca-msg-row__body, .ca-drawer, .ca-dialog, .ca-sheet, .ca-surface-panel) *)) :global(:where(h1, h2, h3, h4, h5, h6)) {
      margin: var(--ca-space-4) 0 var(--ca-space-2);
      padding-top: 0;
      font-size: var(--ca-font-size-body1);
    }
    .ca-markdown:is([data-size='compact'], :not([data-size]):global(:where(.ca-bubble, .ca-msg-row__body, .ca-drawer, .ca-dialog, .ca-sheet, .ca-surface-panel) *)) :global(:where(p, ul, ol, blockquote, .ca-table-wrap)) { margin-block: var(--ca-space-2); font-size: inherit; }
}
</style>
