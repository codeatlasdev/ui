<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { codeSnippet } from '../../i18n/groups/codeSnippet.js';
  import { Copy, Check, TriangleAlert } from '@lucide/svelte';
  import { onDestroy } from 'svelte';
  import { copyToClipboard } from '../../utils/index.js';
  import { announce } from '../../utils/announce.js';
  import { highlight } from '../../utils/highlighter.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import { scrollFocusable } from '../../actions/scroll-focusable.js';
  const t = useMessages(codeSnippet);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'title'> {
    code: string;
    language?: string;
    /** Shown in the toolbar; it names the block and, by default, its copy button ("Copy <title>"). */
    title?: string;
    /** Accessible name of the copy button. Keep the visible word ("Copy") in it. */
    copyLabel?: string;
    class?: string;
  }

  let { code, language = 'svelte', title, copyLabel, class: className = '', ...rest }: Props = $props();
  const uid = $props.id();
  const copyName = $derived(copyLabel ?? (title ? t().codeSnippet.copyNamed(title) : t().codeSnippet.copyCode));

  let copied = $state(false);
  let failed = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let highlightedHtml = $state<string | null>(null);

  // Both themes are emitted as --shiki-light / --shiki-dark; CSS picks one with light-dark(),
  // which follows the color-scheme of wherever the snippet sits (page, theme island, preview).
  $effect(() => {
    const lang = language;
    const src = code;
    // A newer `code` or `language` may have started while this one loaded: keep the last request's result.
    const done = (html: string | null) => {
      if (src === code && lang === language) highlightedHtml = html;
    };
    highlight(src, lang).then(done, () => {
      devWarn('code-snippet-shiki', 'Code shows as plain text: `shiki` did not load. Install it: bun add shiki');
      done(null);
    });
  });

  async function handleCopy() {
    const ok = await copyToClipboard(code);
    copied = ok;
    failed = !ok;
    announce(ok ? t().codeSnippet.copied : t().codeSnippet.failed, ok ? 'polite' : 'assertive');
    clearTimeout(timer);
    timer = setTimeout(() => { copied = false; failed = false; }, 2000);
  }

  onDestroy(() => clearTimeout(timer));
</script>

<div
  role={title ? 'region' : undefined}
  aria-labelledby={title ? `${uid}-title` : undefined}
  {...rest}
  class="ca-code-snippet glass-overlay {className}"
>
  <div class="ca-code-snippet__toolbar">
    {#if title}<span class="ca-code-snippet__title" id="{uid}-title">{title}</span>{/if}
    <span class="ca-code-snippet__lang">{language}</span>
    <button
      class="ca-code-snippet__copy"
      type="button"
      aria-label={copied ? t().codeSnippet.copied : failed ? t().codeSnippet.failed : copyName}
      onclick={handleCopy}
    >
      {#if copied}
        <Check size={14} stroke-width={2.5} />
        <span>{t().codeSnippet.copied}</span>
      {:else if failed}
        <TriangleAlert size={14} stroke-width={2} />
        <span>{t().codeSnippet.failed}</span>
      {:else}
        <Copy size={14} stroke-width={2} />
        <span>{t().codeSnippet.copy}</span>
      {/if}
    </button>
  </div>
  {#if highlightedHtml}
    <div class="ca-code-snippet__pre" {@attach scrollFocusable()}>{@html highlightedHtml}</div>
  {:else}
    <pre class="ca-code-snippet__pre ca-code-snippet__pre--raw" {@attach scrollFocusable()}><code>{code}</code></pre>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-code-snippet {
      /* The light-mode comment colour where the shiki theme's own (#66707B) misses 4.5:1 on the glass surface. */
      --ca-code-snippet-comment-light: rgb(90 99 109);
      border-radius: var(--ca-radius-lg);
      overflow: hidden;
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      margin-top: var(--ca-space-4);
    }

    .ca-code-snippet__toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--ca-space-2) var(--ca-space-4);
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }

    .ca-code-snippet__title {
      min-width: 0;
      overflow-wrap: anywhere;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
    }
    .ca-code-snippet__title + .ca-code-snippet__lang { margin-inline: var(--ca-space-2) auto; }

    .ca-code-snippet__lang {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-hint);
      font-family: var(--ca-font-mono);
    }

    .ca-code-snippet__copy {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1);
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      background: none;
      border: none;
      cursor: pointer;
      padding: var(--ca-space-0-5) var(--ca-space-1-5);
      border-radius: var(--ca-radius-xs);
      transition: color var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-code-snippet__copy:hover {
      color: var(--ca-text-primary);
    }

    .ca-code-snippet__pre {
      margin: 0;
      overflow-x: auto;
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-code-line-height);
    }

    /* Shiki renders a <pre> with inline background, neutralise it so glass shows through */
    .ca-code-snippet__pre :global(pre.shiki) {
      margin: 0;
      padding: var(--ca-space-4);
      background: transparent !important;
      font-family: var(--ca-font-mono);
      font-size: inherit;
      line-height: inherit;
    }

    /* The UA sheet gives <code> a bare `monospace`, resolved per lookup: pin the stack (#468). */
    .ca-code-snippet__pre :global(pre.shiki code) {
      font: inherit;
    }

    .ca-code-snippet__pre :global(.shiki span) {
      color: light-dark(var(--shiki-light), var(--shiki-dark));
    }

    /* github-light-high-contrast comments (#66707B) sit at 4.48:1 on the glass surface; nudge to AA. */
    .ca-code-snippet__pre :global(.shiki span[style*='--shiki-light:#66707B']) {
      color: light-dark(var(--ca-code-snippet-comment-light), var(--shiki-dark));
    }

    /* Fallback raw pre */
    .ca-code-snippet__pre--raw {
      padding: var(--ca-space-4);
      font-family: var(--ca-font-mono);
      color: var(--ca-text-primary);
      background: transparent;
    }
}
</style>
