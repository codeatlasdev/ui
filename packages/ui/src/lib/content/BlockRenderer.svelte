<script lang="ts">
  /**
   * BlockRenderer: draws a block document as the page a reader sees.
   *
   *   <BlockRenderer blocks={post.blocks} />
   *
   * The same blocks `renderBlocksToPdf` writes to a PDF, in the same order. Text fields hold a small inline
   * Markdown (bold, italic, code, link) drawn as elements and text, never as HTML: a script tag in a field shows
   * as the characters typed. A link or an image gets its address only when it is http(s) or relative.
   */
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { scrollFocusable } from '../actions/scroll-focusable.js';
  import { content } from '../i18n/groups/content.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { useOrigin } from '../markdown/origin.svelte.js';
  import { markdownHref, isExternalHref } from '../markdown/safe.js';
  import type { Block } from './blocks.js';
  import Inline from './Inline.svelte';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
    blocks: readonly Block[];
    /** Level of a level-2 heading block (the page already has its `h1`); a level-3 one is one deeper, capped at 6. Default 2. */
    headingStart?: 2 | 3 | 4 | 5;
    /** Draws a block whose type the standard set does not know. Without it such a block is skipped. */
    fallback?: Snippet<[Block]>;
    class?: string;
  }

  let { blocks, headingStart = 2, fallback, class: className = '', ...rest }: Props = $props();
  const origin = useOrigin();

  const t = useMessages(content);
  const KNOWN = ['heading', 'paragraph', 'list', 'checklist', 'steps', 'callout', 'code', 'image', 'video', 'table', 'faq', 'download-file', 'product-link'];

  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const rec = (v: unknown) => (v ?? {}) as Record<string, unknown>;
  const level = (b: Block) => Math.min(6, headingStart + (s(b.level) === '3' ? 1 : 0));
  const tone = (b: Block) => (['info', 'tip', 'warning', 'safety'].includes(s(b.tone)) ? s(b.tone) : 'info');
  const label = (b: Block) => Object.hasOwn(t().content.callout, tone(b)) ? (t().content.callout as Record<string, string>)[tone(b)] : '';
</script>

<div {...rest} class="ca-prose ca-blocks {className}">
  {#each blocks as b (b.id)}
    {#if !KNOWN.includes(b.type)}
      {@render fallback?.(b)}
    {:else if b.type === 'heading'}
      <svelte:element this={`h${level(b)}`}><Inline source={s(b.text)} /></svelte:element>
    {:else if b.type === 'paragraph'}
      <p><Inline source={s(b.text)} /></p>
    {:else if b.type === 'list'}
      <svelte:element this={b.ordered ? 'ol' : 'ul'}>
        {#each list(b.items) as it, i (i)}<li><Inline source={s(it)} /></li>{/each}
      </svelte:element>
    {:else if b.type === 'checklist'}
      <ul class="ca-blocks__checklist">
        {#each list(b.items) as it, i (i)}
          <li><input type="checkbox" checked={!!rec(it).done} disabled aria-labelledby="{b.id}-c{i}" /><span id="{b.id}-c{i}"><Inline source={s(rec(it).text)} /></span></li>
        {/each}
      </ul>
    {:else if b.type === 'steps'}
      <ol class="ca-blocks__steps">
        {#each list(b.items) as it, i (i)}
          <li>
            <strong class="ca-blocks__step-title"><Inline source={s(rec(it).title)} /></strong>
            {#if s(rec(it).body).trim()}<p><Inline source={s(rec(it).body)} /></p>{/if}
          </li>
        {/each}
      </ol>
    {:else if b.type === 'callout'}
      <aside class="ca-blocks__callout" data-tone={tone(b)}>
        <p class="ca-blocks__callout-label">{label(b)}</p>
        <p><Inline source={s(b.text)} /></p>
      </aside>
    {:else if b.type === 'code'}
      <pre class="ca-blocks__code" data-language={s(b.language) || undefined}><code>{s(b.code)}</code></pre>
    {:else if b.type === 'image'}
      {@const src = markdownHref(s(b.src))}
      <figure class="ca-blocks__figure">
        {#if src && !src.startsWith('mailto:')}<img {src} alt={s(b.alt)} loading="lazy" decoding="async" />{:else}<span class="ca-blocks__missing">{s(b.alt)}</span>{/if}
        {#if s(b.caption).trim()}<figcaption>{s(b.caption)}</figcaption>{/if}
      </figure>
    {:else if b.type === 'video'}
      {@const src = markdownHref(s(b.src))}
      {@const poster = markdownHref(s(b.poster))}
      <figure class="ca-blocks__figure">
        {#if src && !src.startsWith('mailto:')}
          <!-- svelte-ignore a11y_media_has_caption -->
          <video {src} poster={poster && !poster.startsWith('mailto:') ? poster : undefined} controls preload="none" aria-labelledby="{b.id}-v"></video>
        {/if}
        <figcaption><strong id="{b.id}-v">{s(b.title)}</strong>{#if s(b.caption).trim()}<span class="ca-blocks__sub">{s(b.caption)}</span>{/if}</figcaption>
      </figure>
    {:else if b.type === 'table'}
      <div class="ca-table-wrap" {@attach scrollFocusable()}>
        <table>
          <thead>
            <tr>{#each list(b.header) as h, c (c)}<th scope="col"><Inline source={s(h)} /></th>{/each}</tr>
          </thead>
          <tbody>
            {#each list(b.rows) as row, r (r)}
              <tr>{#each list(row) as cell, c (c)}<td><Inline source={s(cell)} /></td>{/each}</tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else if b.type === 'faq'}
      <div class="ca-blocks__faq">
        {#each list(b.items) as it, i (i)}
          <details>
            <summary><Inline source={s(rec(it).question)} /></summary>
            <div><Inline source={s(rec(it).answer)} /></div>
          </details>
        {/each}
      </div>
    {:else}
      {@const href = markdownHref(s(b.url))}
      {@const external = !!href && isExternalHref(href, origin())}
      <p class="ca-blocks__link" data-kind={b.type}>
        <a
          href={href && !href.startsWith('mailto:') ? href : undefined}
          download={b.type === 'download-file' ? '' : undefined}
          target={external ? '_blank' : undefined}
          rel={external ? 'noopener noreferrer' : undefined}><Inline source={s(b.label)} /></a>
        {#if s(b.description).trim()}<span class="ca-blocks__sub">{s(b.description)}</span>{/if}
      </p>
    {/if}
  {/each}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-blocks__checklist { padding-left: 0; list-style: none; }
  .ca-blocks__checklist li { display: flex; gap: var(--ca-space-2); align-items: baseline; padding-left: 0; }
  .ca-blocks__checklist li::marker { content: none; }
  .ca-blocks__steps { counter-reset: ca-step; padding-left: 0; list-style: none; }
  .ca-blocks__steps li { counter-increment: ca-step; position: relative; padding-left: var(--ca-space-8); }
  .ca-blocks__steps li::before {
    content: counter(ca-step);
    position: absolute;
    inset-inline-start: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--ca-space-6);
    height: var(--ca-space-6);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-action-hover);
    color: var(--ca-text-primary);
    font-size: var(--ca-font-size-body2);
    font-weight: var(--ca-font-weight-semibold);
  }
  .ca-blocks__step-title { display: block; }
  .ca-blocks__steps p { margin: var(--ca-space-1) 0 0; }

  .ca-blocks__callout {
    margin-block: var(--ca-space-4);
    padding: var(--ca-space-3) var(--ca-space-4);
    border-radius: var(--ca-radius-md);
    border-inline-start: var(--ca-space-1) solid var(--ca-callout-accent);
    background: color-mix(in oklab, var(--ca-callout-accent) 8%, var(--ca-surface-raised));
  }
  .ca-blocks__callout[data-tone='info'] { --ca-callout-accent: var(--ca-semantic-info); }
  .ca-blocks__callout[data-tone='tip'] { --ca-callout-accent: var(--ca-semantic-success); }
  .ca-blocks__callout[data-tone='warning'] { --ca-callout-accent: var(--ca-semantic-warning); }
  .ca-blocks__callout[data-tone='safety'] { --ca-callout-accent: var(--ca-semantic-error); }
  .ca-blocks__callout p { margin: 0; }
  .ca-blocks__callout p + p { margin-top: var(--ca-space-1); }
  .ca-blocks__callout-label { font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }

  .ca-blocks__code {
    margin-block: var(--ca-space-4);
    padding: var(--ca-space-3) var(--ca-space-4);
    overflow-x: auto;
    border-radius: var(--ca-radius-md);
    background: var(--ca-surface-sunken);
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-body2);
    line-height: var(--ca-line-height-prose);
  }
  .ca-blocks__figure { margin-inline: 0; }
  .ca-blocks__figure img,
  .ca-blocks__figure video { display: block; max-width: 100%; height: auto; border-radius: var(--ca-radius-md); }
  .ca-blocks__figure figcaption { margin-top: var(--ca-space-2); color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  .ca-blocks__sub { display: block; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); font-weight: normal; }
  .ca-blocks__missing { display: block; padding: var(--ca-space-4); border-radius: var(--ca-radius-md); background: var(--ca-action-hover); color: var(--ca-text-secondary); }

  .ca-blocks__faq details { margin: 0; border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle); }
  .ca-blocks__faq summary { padding-block: var(--ca-space-3); min-height: var(--ca-touch-target); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .ca-blocks__faq details > div { padding-bottom: var(--ca-space-3); }

  .ca-blocks__link { padding: var(--ca-space-3) var(--ca-space-4); border: var(--ca-border-width) solid var(--ca-outline-subtle); border-radius: var(--ca-radius-md); background: var(--ca-surface-raised); }
  .ca-blocks__link a { font-weight: var(--ca-font-weight-semibold); }
  @media (forced-colors: active) {
    .ca-blocks__callout, .ca-blocks__link { border-color: CanvasText; }
  }
}
</style>
