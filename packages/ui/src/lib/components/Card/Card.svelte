<script lang="ts">
  import './card-press.css';
  /**
   * Card — a Surface with a header (`title`, `headerActions`), padding and an optional link.
   * Every Surface prop (`elevation`, `material`, `tone`, `variant`, `radius`, `glow`) passes through;
   * `material` defaults to `auto`, which follows the theme.
   *
   *   <Card title="Revenue" headingLevel={2} elevation={2}>…</Card>
   *   <Card href="/docs" title="Docs" interactive>…</Card>
   *
   * The content is already padded (`--ca-card-padding`, 20px). Do not wrap it in a padded `<div>`:
   * the two add up to 40px. Use `padding` for another density, `flush` when you bring your own.
   */
  import type { ComponentProps, Snippet } from 'svelte';
  import type { HeadingLevel } from '../../types.js';
  import Surface from '../Surface/Surface.svelte';
  import { checkButtonCard, checkDoublePadding, checkNested } from './card-dev.js';
  import BlockHeader from './BlockHeader.svelte';
  import { routed } from '../../utils/route-link.js';

  interface Props extends Omit<ComponentProps<typeof Surface>, 'as' | 'children'> {
    /** A muted line under the title. */
    description?: string | Snippet;
    /** With `onclick` and no `href` the card is a button: named by `title`, so keep controls out of it. */
    onclick?: (event: MouseEvent) => void;
    /** With `onclick`: the button cannot be pressed. */
    disabled?: boolean;
    /** Renders the card as a link (an `<a>`, interactive). */
    href?: string;
    /** Link target. `_blank` also sets `rel="noopener noreferrer"`. */
    target?: string;
    /** Header title. */
    title?: string;
    /**
     * Renders `title` as `<h2>`–`<h6>` so the card is a section in the page outline.
     * Omit for a plain paragraph. Only the tag changes, never the look.
     */
    headingLevel?: HeadingLevel;
    /** Actions aligned to the end of the header. */
    headerActions?: Snippet;
    /**
     * Content padding: `'none'`, `'sm'` (12px), `'md'` (20px, the default), `'lg'` (32px), or any
     * CSS length (`'1.5rem'`) or number (px). It sets `--ca-card-padding` on this card only.
     * `flush` is the alias of `'none'` and wins over `padding`.
     */
    padding?: 'none' | 'sm' | 'md' | 'lg' | (string & {}) | number;
    /** Removes all padding, for tables, images and code that touch the edges. */
    flush?: boolean;
    /** `width: 100%`. */
    full?: boolean;
    /**
     * Stacks the children in a column with this spacing: `'sm'` (8px), `'md'` (16px), `'lg'` (24px),
     * or any CSS length / number (px). Omit for normal flow. Without it several inline controls
     * (Checkbox, Switch, TextField) sit side by side with no space between them.
     */
    gap?: 'sm' | 'md' | 'lg' | (string & {}) | number;
    /** Loading placeholder: same size as the loaded card (content keeps its layout, hidden), announced as busy. */
    skeleton?: boolean;
    class?: string;
    children?: Snippet;
  }

  let {
    href, target,
    title,
    description,
    onclick,
    disabled = false,
    headingLevel,
    headerActions,
    padding,
    flush = false,
    full = false,
    gap,
    skeleton = false,
    class: className = '',
    style,
    children,
    ...rest
  }: Props = $props();

  const STEPS = ['none', 'sm', 'md', 'lg'];
  const step = $derived(typeof padding === 'string' && STEPS.includes(padding) ? padding : undefined);
  const custom = $derived(
    flush || padding === undefined || step !== undefined ? undefined : typeof padding === 'number' ? `${padding}px` : padding
  );
  const GAPS = ['sm', 'md', 'lg'];
  const gapStep = $derived(typeof gap === 'string' && GAPS.includes(gap) ? gap : undefined);
  const gapCustom = $derived(
    gap === undefined || gapStep !== undefined ? undefined : typeof gap === 'number' ? `${gap}px` : gap
  );
  // The only inline style is the custom properties: the values are the consumer's, there is no class for them.
  const styleAttr = $derived(
    [custom ? `--ca-card-padding:${custom}` : '', gapCustom ? `--ca-card-gap:${gapCustom}` : '', style]
      .filter(Boolean)
      .join(';') || undefined
  );

  const uid = $props.id();
  const press = $derived(!href && !!onclick);
  const cls = $derived(
    ['ca-card', flush ? 'ca-card--flush' : '', full ? 'ca-card--full' : '', className]
      .filter(Boolean)
      .join(' ')
  );
  // A plain click on an internal card link goes to the app's router (`setRouter`), after the caller's own onclick.
  const link = $derived(
    href
      ? { href, target, rel: target === '_blank' ? 'noopener noreferrer' : undefined, onclick: routed(onclick) }
      : press
        ? { type: 'button' as const, onclick, disabled, 'aria-labelledby': title ? `${uid}-title` : undefined }
        : { onclick }
  );
  const describedBy = $derived(
    description && (href || press || rest.role === 'region') ? `${uid}-desc` : press && title ? `${uid}-body` : undefined
  );
</script>

<Surface
  as={href ? 'a' : press ? 'button' : 'div'}
  interactive={href || press ? true : undefined}
  aria-describedby={describedBy}
  {...rest}
  {...link}
  class={cls}
  style={styleAttr}
  data-padding={flush ? undefined : step}
  data-gap={gap === undefined ? undefined : (gapStep ?? 'custom')}
  {@attach (el) => checkDoublePadding(el, flush || step === 'none')}
  {@attach checkNested}
  {@attach press ? checkButtonCard : undefined}
  data-skeleton={skeleton ? '' : undefined}
  aria-busy={skeleton ? 'true' : undefined}
>
  {#if title || description || headerActions}
    <BlockHeader
      block="ca-card"
      tag={press ? 'span' : headingLevel ? `h${headingLevel}` : 'p'}
      id={uid}
      {title}
      {description}
      actions={headerActions}
    />
  {/if}
  <!-- A button's content is not read on its own: without a description, the body describes it. -->
  {#if press && title && !description}
    <span class="ca-x-card-body" id="{uid}-body">{@render children?.()}</span>
  {:else}
    {@render children?.()}
  {/if}
</Surface>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Appearance tokens, each falling back to the Surface variable it replaces, so a card with none
       set paints exactly what .ca-surface paints (material, elevation, tone and variant still apply):
       --ca-card-bg (a solid fill), --ca-card-radius, --ca-card-border (a full border shorthand),
       --ca-card-shadow (a box-shadow, `none` for flat). */
    :global(.ca-card) {
      overflow: hidden;
      padding: var(--ca-card-padding);
      background: var(--ca-surface-tint), var(--ca-card-bg, var(--ca-surface-fill));
      border-radius: var(--ca-card-radius, var(--ca-surface-radius));
      border: var(--ca-card-border, 0 solid transparent);
      box-shadow: var(--ca-card-shadow, var(--ca-surface-shadow), var(--ca-surface-edge), var(--ca-surface-glow));
    }

    /* A card inside a card takes a concentric radius: the outer radius minus the outer padding (#915). Keyed
       on the outer card's padding step, because a custom property set on every card would resolve on the inner one. */
    :global(.ca-card) :global(.ca-card) { --ca-surface-radius: max(0px, calc(var(--ca-radius-lg) - var(--ca-card-padding))); }
    :global(.ca-card[data-padding='sm']) :global(.ca-card) { --ca-surface-radius: max(0px, calc(var(--ca-radius-lg) - var(--ca-space-3))); }
    :global(.ca-card[data-padding='lg']) :global(.ca-card) { --ca-surface-radius: max(0px, calc(var(--ca-radius-lg) - var(--ca-space-8))); }
    :global(.ca-card[data-padding='none']) :global(.ca-card),
    :global(.ca-card--flush) :global(.ca-card) { --ca-surface-radius: var(--ca-radius-lg); }
    :global(.ca-card[data-padding='none']) { padding: 0; }
    :global(.ca-card[data-padding='sm'])   { padding: var(--ca-space-3); }
    :global(.ca-card[data-padding='md'])   { padding: var(--ca-space-5); }
    :global(.ca-card[data-padding='lg'])   { padding: var(--ca-space-8); }
    :global(.ca-card--flush) { padding: 0; }
    :global(.ca-card--full)  { width: 100%; }

    :global(.ca-card[data-gap]) {
      display: flex;
      flex-direction: column;
      gap: var(--ca-card-gap, var(--ca-space-4));
    }
    :global(.ca-card[data-gap='sm']) { gap: var(--ca-space-2); }
    :global(.ca-card[data-gap='md']) { gap: var(--ca-space-4); }
    :global(.ca-card[data-gap='lg']) { gap: var(--ca-space-6); }
    /* A card with `onclick` is a button: the box of a card, not of a control. */
    :global(button.ca-card) { display: block; inline-size: 100%; font: inherit; color: inherit; text-align: start; }
    :global(button.ca-card[data-gap]) { display: flex; }
    :global(button.ca-card:disabled) { opacity: var(--ca-card-disabled-opacity, 0.6); }
    .ca-x-card-body { display: contents; }

    /* The stack's gap replaces the header's own bottom margin. */
    :global(.ca-card[data-gap] .ca-card__header :is(.ca-card__title, .ca-card__heading, .ca-card__header-actions)) { margin-bottom: 0; }
    :global(.ca-card[data-gap] .ca-card__heading > .ca-card__title) { margin-bottom: var(--ca-space-1); }

    /* A card with no padding gives its header the default card's top, so two titles in a row line up (#2601; the token
       may hold two values), and the sides of a table cell. */
    :global(.ca-card[data-gap] .ca-card__header) { row-gap: var(--ca-space-2); }
    :global(.ca-card:is(.ca-card--flush, [data-padding='none']) .ca-card__header) {
      padding: var(--ca-card-padding);
      padding-inline: var(--ca-space-5);
      padding-bottom: 0;
    }
}
</style>
