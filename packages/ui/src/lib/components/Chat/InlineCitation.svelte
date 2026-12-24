<script lang="ts">
  import { chain } from '../../utils/chain.js';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  const t = useMessages(aiChat);

  /**
   * InlineCitation: the `[1]` inside a sentence. A button named "Source 1: title" that moves focus to
   * row `n` of the `Sources` list with the same `idPrefix` and calls `onselect(n)`.
   *
   * Usage:
   *   <InlineCitation n={1} title="Pricing guide" idPrefix={message.id} />
   */
  interface Props extends Omit<HTMLButtonAttributes, 'title' | 'onselect' | 'class' | 'type' | 'aria-label'> {
    /** Position in the sources list, from 1. */
    n: number;
    /** Title of the source, for the accessible name. */
    title: string;
    /** Same prefix as the `Sources` list of this message. Default `chat`. */
    idPrefix?: string;
    onselect?: (n: number) => void;
    class?: string;
  }
  let { n, title, idPrefix = 'chat', onselect, class: className = '', ...rest }: Props = $props();

  function go() {
    onselect?.(n);
    const row = document.getElementById(`${idPrefix}-source-${n}`);
    row?.focus();
    row?.scrollIntoView({ block: 'nearest' });
  }
</script>

<button {...rest} type="button" class="ca-citation {className}" aria-label={t().aiChat.sources.source(n, title)} onclick={chain(rest.onclick, go)}>[{n}]</button>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-citation {
      display: inline;
      padding: 0 var(--ca-space-0-5);
      border: 0;
      border-radius: var(--ca-radius-xs);
      background: transparent;
      color: var(--ca-brand-text);
      font: inherit;
      font-size: var(--ca-citation-font-size, 0.85em);
      vertical-align: super;
      line-height: 1;
    }
    .ca-citation:hover { text-decoration: underline; }
    /* A fingertip is wider than the glyph: the target grows without moving the text. */
    @media (pointer: coarse) {
      .ca-citation { position: relative; }
      .ca-citation::after { content: ''; position: absolute; inset: calc((var(--ca-touch-target) - 1em) / -2); }
    }
}
</style>
