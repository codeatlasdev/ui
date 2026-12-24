<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { typography, type TypographyProps } from './typography.js';
  import './typography.css';

  /**
   * Text: a run of text in one of the named type roles. The role is a size, leading, tracking and
   * weight bundle (`--ca-text-<role>-*`) that `ThemeOptions.type` overrides for the whole app,
   * library components included. `num` renders tabular digits for counts, times and prices.
   * `tone`, `lines`, `numeric`, `align`, `truncate` and `preserveLines` cover the usual CSS.
   *
   *   <Text role="label">Email</Text>
   *   <Text role="num" tone="danger">-$1,240.00</Text>
   *   <Text lines={1}>A very long customer name</Text>
   */
  type Role = 'title' | 'heading' | 'body' | 'label' | 'caption' | 'num';

  /** Other attributes go to the root `<svelte:element>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'role' | 'class' | 'children'>, TypographyProps {
    /** Type role. Defaults to `body`. */
    role?:     Role;
    /** Element to render. Only the tag changes, never the look. Defaults to `span`. */
    as?:       'span' | 'p' | 'div' | 'strong' | 'em' | 'small' | 'label' | 'dt' | 'dd' | 'li';
    /**
     * Where one line is cut when it does not fit: `end` (as `lines={1}`), `start` for paths that share a prefix,
     * `middle` to keep the end of a file name. The whole text stays in the accessible name and in a copy.
     */
    truncate?: 'start' | 'middle' | 'end';
    /** Keeps the line breaks of text a person typed; long words still wrap. */
    preserveLines?: boolean;
    class?:    string;
    children?: Snippet;
  }

  let {
    role = 'body', as = 'span', tone, lines, numeric, align, truncate, preserveLines = false,
    class: className = '', style, children, ...rest
  }: Props = $props();

  // `middle`: once the line does not fit, the last characters are written again after the cut one.
  function keepEnd(head: HTMLElement) {
    const node = head.parentElement!;
    const measure = () => {
      const full = head.textContent?.trim() ?? '';
      delete node.dataset.tail;
      if (head.scrollWidth > head.clientWidth) node.dataset.tail = full.slice(-Math.min(12, full.length >> 1));
    };
    const size = new ResizeObserver(measure);
    size.observe(node);
    const text = new MutationObserver(measure);
    text.observe(head, { subtree: true, childList: true, characterData: true });
    return () => {
      size.disconnect();
      text.disconnect();
    };
  }
</script>

<svelte:element
  {...rest}
  this={as}
  class="ca-text ca-text-{role} {className}"
  {...typography({ tone, lines: truncate ? 1 : lines, numeric, align }, style)}
  data-truncate={truncate}
  data-pre={preserveLines ? '' : undefined}
>
  {#if truncate === 'start'}
    <!-- The box runs right to left so the ellipsis falls on the left; the text keeps its own direction. -->
    <bdi dir="ltr" data-ca-audit-ignore="gutter: cut at its start and clipped inside its box">{@render children?.()}</bdi>
  {:else if truncate === 'middle'}
    <span class="ca-x-text-head" {@attach keepEnd} data-ca-audit-ignore="truncated-with-room: the end of the line is written after the cut">{@render children?.()}</span>
  {:else}
    {@render children?.()}
  {/if}
</svelte:element>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-text { margin: 0; color: inherit; font: var(--_w) var(--_s) / var(--_l) var(--_f); letter-spacing: var(--_t); }
    .ca-text-title   { --_w: var(--ca-text-title-weight, var(--ca-font-weight-heading)); --_s: var(--ca-text-title-size, var(--ca-font-size-h3)); --_l: var(--ca-text-title-leading, var(--ca-line-height-tight)); --_f: var(--ca-font-display); --_t: var(--ca-text-title-tracking, var(--ca-heading-tracking)); }
    .ca-text-heading { --_w: var(--ca-text-heading-weight, var(--ca-font-weight-heading)); --_s: var(--ca-text-heading-size, var(--ca-font-size-h5)); --_l: var(--ca-text-heading-leading, var(--ca-line-height-tight)); --_f: var(--ca-font-display); --_t: var(--ca-text-heading-tracking, var(--ca-heading-tracking)); }
    .ca-text-body    { --_w: var(--ca-text-body-weight, var(--ca-font-weight-regular)); --_s: var(--ca-font-size-body1); --_l: var(--ca-text-body-leading, var(--ca-line-height-body)); --_f: var(--ca-font-sans); --_t: var(--ca-text-body-tracking, normal); }
    .ca-text-label   { --_w: var(--ca-text-label-weight, var(--ca-font-weight-medium)); --_s: var(--ca-font-size-label); --_l: var(--ca-text-label-leading, var(--ca-line-height-snug)); --_f: var(--ca-font-sans); --_t: var(--ca-label-tracking); }
    .ca-text-caption { --_w: var(--ca-text-caption-weight, var(--ca-font-weight-regular)); --_s: var(--ca-font-size-caption); --_l: var(--ca-text-caption-leading, var(--ca-line-height-snug)); --_f: var(--ca-font-sans); --_t: var(--ca-text-caption-tracking, normal); }
    .ca-text-num     { --_w: var(--ca-text-num-weight, var(--ca-font-weight-medium)); --_s: var(--ca-text-num-size, var(--ca-font-size-body2)); --_l: var(--ca-text-num-leading, var(--ca-line-height-tight)); --_f: var(--ca-font-sans); --_t: var(--ca-text-num-tracking, normal); font-variant-numeric: tabular-nums; }
    /* An amount or a time is never cut at its sign. */
    .ca-text-num { white-space: nowrap; }

    .ca-text[data-pre] { white-space: pre-line; overflow-wrap: anywhere; }
    .ca-text[data-pre]:not([data-lines]) { display: block; }
    .ca-text[data-truncate="start"] { direction: rtl; text-align: end; }
    .ca-text[data-truncate="middle"] { display: flex; }
    .ca-x-text-head { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    /* Empty alternative text: a screen reader already has the whole line. */
    .ca-text[data-tail]::after { content: attr(data-tail) / ""; flex: none; white-space: pre; }
}
</style>
