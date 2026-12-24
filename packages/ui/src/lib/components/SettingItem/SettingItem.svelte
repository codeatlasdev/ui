<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ChevronRight } from '@lucide/svelte';
  import type { Snippet } from 'svelte';

  /**
   * A settings row. By default a `<label>` around one control. With `href` it is a link, with `onclick` a
   * button: the whole row is the target (44px tall at least), a chevron points to where it goes, and on a
   * coarse pointer the row fills while it is pressed. Put the rows in a `SettingGroup` for the grouped
   * look: an inset separator that starts after the icon.
   */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'onclick' | 'type' | 'aria-busy'> {
    /** The row's title: a string, or a snippet for a badge beside it. It names the row, so keep text in it and no control. */
    label: string | Snippet;
    /** The line under it: a string or a snippet. */
    description?: string | Snippet;
    class?: string;
    /** The control (Switch, Button, etc.). In a link or button row it is a value, never a second control. */
    children?: Snippet;
    /** Leading icon. The separator under the row starts after it. */
    icon?: Snippet;
    /** Renders the row as a link. */
    href?: string;
    /** Renders the row as a button (ignored with `href`). */
    onclick?: (event: MouseEvent) => void;
    /** Trailing chevron. Default: on for a link or button row, off otherwise. */
    chevron?: boolean;
    /** A loading placeholder of the same height as the loaded row; not interactive. */
    skeleton?: boolean;
  }

  let {
    label,
    description,
    class: className = '',
    children,
    icon,
    href,
    onclick,
    chevron,
    skeleton = false,
    ...rest
  }: Props = $props();

  const kind = $derived(skeleton ? 'div' : href !== undefined ? 'a' : onclick ? 'button' : 'label');
  const showChevron = $derived(chevron ?? (kind === 'a' || kind === 'button'));
  const cls = $derived(
    `ca-setting-item ${className}${kind === 'a' || kind === 'button' ? ' ca-setting-item--press' : ''}${icon ? ' ca-setting-item--icon' : ''}`
  );
</script>

{#snippet inner()}
  {#if icon}<span class="ca-setting-item__icon" aria-hidden="true">{@render icon()}</span>{/if}
  <span class="ca-x-setting-item-main">
  <span class="ca-setting-item__text">
    <span class="ca-setting-item__label">{#if typeof label === 'string'}{label}{:else}{@render label()}{/if}</span>
    {#if description}
      <span class="ca-setting-item__desc">{#if typeof description === 'string'}{description}{:else}{@render description()}{/if}</span>
    {/if}
  </span>
  {#if children}
    <span class="ca-setting-item__control">
      {@render children()}
    </span>
  {/if}
  </span>
  {#if showChevron}
    <span class="ca-setting-item__chevron" aria-hidden="true"><ChevronRight size={16} /></span>
  {/if}
  <span class="ca-setting-item__rule" aria-hidden="true"></span>
{/snippet}

{#if kind === 'a'}
  <a {...rest} class={[cls, className]} href={linkUrl(href)}>{@render inner()}</a>
{:else if kind === 'button'}
  <button {...rest} class={[cls, className]} type="button" {onclick}>{@render inner()}</button>
{:else if kind === 'div'}
  <div {...rest} class={[cls, className]} data-skeleton aria-busy="true">{@render inner()}</div>
{:else}
  <!-- A wrapping <label> names the first labelable control inside (Switch, input,
       select, button) and makes the text clickable, with no id plumbing. -->
  <label {...rest} class={[cls, className]}>{@render inner()}</label>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-setting-item {
      --ca-setting-item-gap: var(--ca-space-4);
      --ca-setting-item-icon: var(--ca-space-7);
      position: relative;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-setting-item-gap);
      padding: var(--ca-space-3) var(--ca-setting-item-px, 0);
      min-height: max(var(--ca-space-12), var(--ca-touch-target));
      cursor: default;
    }
    .ca-setting-item--press {
      inline-size: 100%;
      margin: 0;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: start;
      text-decoration: none;
      -webkit-tap-highlight-color: transparent;
    }
    .ca-setting-item__icon {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      inline-size: var(--ca-setting-item-icon);
      block-size: var(--ca-setting-item-icon);
      color: var(--ca-text-secondary);
    }
    /* Text and control: the control goes under the text when the text would get narrower than its floor (#2817).
       Sized by the row itself, so it also works in a narrow drawer. */
    .ca-x-setting-item-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2) var(--ca-setting-item-gap);
    }
    .ca-setting-item__text {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
      flex: 1 1 var(--ca-setting-item-text-min, 10rem);
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .ca-setting-item__label {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
    }
    .ca-setting-item__desc {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      line-height: var(--ca-line-height-snug);
    }
    .ca-setting-item__control {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-2);
      max-width: 100%;
    }
    .ca-setting-item--press .ca-setting-item__control {
      color: var(--ca-text-secondary);
      font-size: var(--ca-font-size-body2);
    }
    .ca-setting-item__chevron {
      flex-shrink: 0;
      display: inline-flex;
      color: var(--ca-text-secondary);
    }
    :global([dir='rtl']) .ca-setting-item__chevron { scale: -1 1; }
    /* The separator above the row, drawn only inside a SettingGroup (see there). It starts where the
       text starts: after the padding, and after the icon when the row has one. */
    .ca-setting-item__rule {
      display: none;
      position: absolute;
      inset-block-start: 0;
      inset-inline: var(--ca-setting-item-px, 0) 0;
      border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle);
      pointer-events: none;
    }
    .ca-setting-item--icon .ca-setting-item__rule {
      inset-inline-start: calc(var(--ca-setting-item-px, 0px) + var(--ca-setting-item-icon) + var(--ca-setting-item-gap));
    }
    @media (hover: hover) and (pointer: fine) {
      .ca-setting-item--press:hover { background: var(--ca-action-hover); }
    }
    /* Pressed: only where a finger covers the row and hides the hover. A mouse press adds nothing. */
    @media (pointer: coarse) {
      .ca-setting-item--press:active { background: var(--ca-action-selected); }
    }
    .ca-setting-item--press:focus-visible { --ca-focus-offset: calc(-1 * var(--ca-border-width-focus)); }
}
</style>
