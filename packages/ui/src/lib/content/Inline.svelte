<script lang="ts">
  /**
   * The inline Markdown of a block field: bold, italic, strikethrough, code and links, drawn as elements and text. Never HTML:
   * a script tag in the source is text, and a link gets an `href` only when `markdownHref` accepts it.
   * Internal: `BlockRenderer` uses it.
   */
  import { useOrigin } from '../markdown/origin.svelte.js';
  import { parseInline } from '../markdown/inline.js';
  import type { Inline } from '../markdown/tree.js';
  import { isExternalHref } from '../markdown/safe.js';

  interface Props {
    source: string;
  }

  let { source }: Props = $props();
  const origin = useOrigin();
  const nodes = $derived(parseInline(source));
</script>

{#snippet draw(list: Inline[])}
  {#each list as n, i (i)}
    {#if n.t === 'text'}{n.v}
    {:else if n.t === 'code'}<code>{n.v}</code>
    {:else if n.t === 'strong'}<strong>{@render draw(n.c)}</strong>
    {:else if n.t === 'em'}<em>{@render draw(n.c)}</em>
    {:else if n.t === 'br'}<br />
    {:else if n.t === 'link'}
      {@const external = n.external && isExternalHref(n.href, origin())}
      <a href={n.href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer nofollow' : undefined}>{@render draw(n.c)}</a>
    {:else if n.t === 'del'}<del>{@render draw(n.c)}</del>
    {/if}
  {/each}
{/snippet}

{@render draw(nodes)}
