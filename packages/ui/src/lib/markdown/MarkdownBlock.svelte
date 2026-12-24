<script lang="ts">
  /**
   * One top-level piece of a Markdown source. It parses only its own `source`, so while a reply streams in
   * only the last piece changes and every earlier one is left alone. Internal: use `Markdown`.
   */
  import type { Snippet } from 'svelte';
  import CodeSnippet from '../components/CodeSnippet/CodeSnippet.svelte';
  import { scrollFocusable } from '../actions/scroll-focusable.js';
  import { parseBlocks } from './parse.js';
  import { isExternalHref, type MarkdownLink } from './safe.js';
  import type { Block, Inline } from './tree.js';

  interface Props {
    source: string;
    /** This is the piece still being written: close what is open. */
    heal?: boolean;
    /** Level of a `#` heading; deeper ones follow (`#` → this, `##` → this + 1), capped at 6. */
    headingStart?: number;
    /** Code without colours and copy button. */
    plainCode?: boolean;
    /** `location.origin` once mounted: a link to it is not external. */
    origin?: string;
    link?: Snippet<[MarkdownLink]>;
  }

  let { source, heal = false, headingStart = 2, plainCode = false, origin, link }: Props = $props();

  const blocks = $derived(parseBlocks(source, heal));
  const level = (depth: number) => Math.min(6, headingStart + depth - 1);
</script>

{#snippet inline(nodes: Inline[])}
  {#each nodes as n, i (i)}
    {#if n.t === 'text'}{n.v}
    {:else if n.t === 'code'}<code>{n.v}</code>
    {:else if n.t === 'strong'}<strong>{@render inline(n.c)}</strong>
    {:else if n.t === 'em'}<em>{@render inline(n.c)}</em>
    {:else if n.t === 'del'}<del>{@render inline(n.c)}</del>
    {:else if n.t === 'br'}<br />
    {:else if n.t === 'link'}
      {@const external = n.external && isExternalHref(n.href, origin)}
      {#if link}{#snippet children()}{@render inline(n.c)}{/snippet}{@render link({ href: n.href, external, children })}{:else}<a href={n.href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer nofollow' : undefined}>{@render inline(n.c)}</a>{/if}
    {/if}
  {/each}
{/snippet}

{#snippet render(list: Block[], tight: boolean)}
  {#each list as b, i (i)}
    {#if b.t === 'p'}
      {#if tight}{@render inline(b.c)}{:else}<p>{@render inline(b.c)}</p>{/if}
    {:else if b.t === 'heading'}
      <svelte:element this={`h${level(b.depth)}`}>{@render inline(b.c)}</svelte:element>
    {:else if b.t === 'code'}
      {#if plainCode}<pre class="ca-markdown__code"><code>{b.v}</code></pre>{:else}<CodeSnippet code={b.v} language={b.lang || 'text'} class="ca-markdown__code" />{/if}
    {:else if b.t === 'quote'}
      <blockquote>{@render render(b.c, false)}</blockquote>
    {:else if b.t === 'hr'}
      <hr />
    {:else if b.t === 'list'}
      <svelte:element this={b.ordered ? 'ol' : 'ul'} start={b.ordered && b.start !== 1 ? b.start : undefined}>
        {#each b.items as item, n (n)}
          <li>{@render render(item, item.length === 1 && item[0].t === 'p')}</li>
        {/each}
      </svelte:element>
    {:else if b.t === 'table'}
      <div class="ca-table-wrap" {@attach scrollFocusable()}>
        <table>
          <thead>
            <tr>
              {#each b.head as cell, c (c)}<th scope="col" data-align={b.align[c]}>{@render inline(cell)}</th>{/each}
            </tr>
          </thead>
          <tbody>
            {#each b.rows as row, r (r)}
              <tr>
                {#each row as cell, c (c)}<td data-align={b.align[c]}>{@render inline(cell)}</td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/each}
{/snippet}

{@render render(blocks, false)}
