<script lang="ts">
  /**
   * CopyText: a value read in a line of text or a table cell, copied with one click: a short link, an id, a key prefix.
   * It stays on one line and ends in an ellipsis; the whole value is its tooltip and its accessible name.
   *
   *   <CopyText value="https://atla.bio/promo" display="atla.bio/promo" />
   *
   * A value with a label and a box of its own (an API key on a settings page) is `CopyField`; a copy action with no value
   * to read is `CopyButton`.
   */
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { Check, Copy } from '@lucide/svelte';
  import { useCopy } from './copy.svelte.js';

  /** Other attributes go to the root `<button>`. */
  interface Props extends Omit<HTMLButtonAttributes, 'value' | 'children' | 'class' | 'type' | 'onclick' | 'oncopy'> {
    /** What is copied. */
    value: string;
    /** What is read, when it is not the value itself ("atla.bio/promo"). */
    display?: string;
    /** Monospace, for a code, a key or a URL. Default true; false for a name or an email. */
    mono?: boolean;
    /** Breaks a long value onto more lines instead of cutting it. */
    wrap?: boolean;
    size?: 'sm' | 'md';
    /** `neutral` (default) reads as the text around it; `brand` as a link. */
    tone?: 'neutral' | 'brand';
    /** Success toast after copying. Omit for no toast: the check mark and the announcement are always there. */
    toast?: string;
    oncopy?: (value: string) => void;
    class?: string;
  }

  let { value, display, mono = true, wrap = false, size = 'md', tone = 'neutral', toast, oncopy, class: className = '', ...rest }: Props = $props();

  const action = useCopy(() => ({ value, toast, oncopy }));
  const shown = $derived(display ?? value);
  // The name holds the text on screen (WCAG 2.5.3) and the whole value.
  const name = $derived(value.includes(shown) ? value : `${shown}, ${value}`);
</script>

<button
  title={value}
  aria-label="{action.label} {name}"
  {...rest}
  type="button"
  class={['ca-copy-text', className]}
  data-size={size}
  data-tone={tone}
  data-mono={mono ? '' : undefined}
  data-wrap={wrap ? '' : undefined}
  data-copied={action.copied ? '' : undefined}
  onclick={action.copy}
>
  <span class="ca-copy-text__value">{shown}</span>
  <span class="ca-copy-text__icon" aria-hidden="true">{#if action.copied}<Check size={14} />{:else}<Copy size={14} />{/if}</span>
</button>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-copy-text {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1-5);
      max-width: 100%;
      min-width: 0;
      min-height: var(--ca-space-6);
      padding: 0;
      border: 0;
      border-radius: var(--ca-radius-xs);
      background: none;
      color: inherit;
      font: inherit;
      font-size: var(--ca-font-size-body2);
      text-align: start;
      vertical-align: middle;
    }
    .ca-copy-text[data-size='sm'] { font-size: var(--ca-font-size-caption); }
    .ca-copy-text[data-mono] { font-family: var(--ca-font-mono); }
    .ca-copy-text[data-tone='brand'] { color: var(--ca-brand-text); }
    .ca-copy-text__value {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ca-copy-text[data-wrap] .ca-copy-text__value { white-space: normal; overflow-wrap: anywhere; }
    .ca-copy-text__icon { display: inline-flex; flex: none; color: var(--ca-text-hint); }
    .ca-copy-text:hover .ca-copy-text__icon { color: inherit; }
    .ca-copy-text[data-copied] .ca-copy-text__icon { color: var(--ca-semantic-success); }
}
</style>
