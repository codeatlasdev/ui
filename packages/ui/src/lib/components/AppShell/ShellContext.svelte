<script lang="ts">
  // Opt-in: the current context of the app (the workspace, the account, the tenant an admin acts as) as one tappable
  // control. Pass it as `AppShellLayout`'s `context` snippet and it sits at the top of the panel or the sidebar and
  // at the end of the mobile header; in the rail (`railTop`) only the leading mark shows. `onclick` opens whatever
  // switches it (a menu, a sheet): `aria-haspopup` and `aria-expanded` go to the button like any attribute.
  // `elevated` is the administrative mode: while the context is elevated a warning band says so in words, in the
  // warning colour, so it is never missed and never colour alone.
  import { ChevronsUpDown } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children'> {
    /** Name of the context ("Acme Corp"). It is the button's name. */
    label: string;
    /** A second line (the role, the plan): the button's description. Hidden in the mobile header and the rail. */
    caption?: string;
    /** Mark before the name (an avatar, a logo). */
    leading?: Snippet;
    /** The context is elevated (acting as an administrator, as another tenant). */
    elevated?: boolean;
    /** The words of the band while `elevated` ("Admin mode"). Translate it yourself: the shell cannot. */
    elevatedLabel?: string;
    class?: string;
  }

  let { label, caption, leading, elevated = false, elevatedLabel, class: className = '', ...rest }: Props = $props();
  // Named by reference, not by content: in the rail the text is not drawn (only the mark) and a reference still reads it.
  const id = $props.id();
</script>

<div class="ca-shell-context {className}" data-elevated={elevated ? '' : undefined}>
  <button
    type="button"
    class="ca-shell-context__button"
    {...rest}
    aria-labelledby={rest['aria-labelledby'] ?? `${id}-label`}
    aria-describedby={[caption ? `${id}-caption` : '', rest['aria-describedby'] ?? ''].filter(Boolean).join(' ') || undefined}
  >
    {#if leading}<span class="ca-shell-context__mark" aria-hidden="true">{@render leading()}</span>{/if}
    <span class="ca-shell-context__text">
      <span class="ca-shell-context__label" id="{id}-label">{label}</span>
      {#if caption}<span class="ca-shell-context__caption" id="{id}-caption">{caption}</span>{/if}
    </span>
    <ChevronsUpDown class="ca-shell-context__chevron" size={14} aria-hidden="true" />
  </button>
  {#if elevated && elevatedLabel}<span class="ca-shell-context__band" role="status">{elevatedLabel}</span>{/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-shell-context {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: var(--ca-space-1);
      min-width: 0;
      width: 100%;
    }
    .ca-shell-context__button {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      width: 100%;
      min-width: 0;
      min-height: var(--ca-touch-target);
      padding: var(--ca-space-1) var(--ca-space-2);
      border: none;
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      text-align: start;
      cursor: pointer;
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-shell-context__button:hover { background: var(--ca-action-hover); }
    .ca-shell-context__mark {
      display: inline-flex;
      flex: none;
      align-items: center;
    }
    .ca-shell-context__text {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .ca-shell-context__label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-semibold);
    }
    .ca-shell-context__caption {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    .ca-shell-context__button > :global(.ca-shell-context__chevron) {
      flex: none;
      color: var(--ca-text-secondary);
    }

    /* Elevated: a band of warning fill and contrast, with the words in it. */
    .ca-shell-context__band {
      padding: var(--ca-space-0-5) var(--ca-space-2);
      border-radius: var(--ca-radius-sm);
      background: var(--ca-semantic-warning-fill, var(--ca-semantic-warning));
      color: var(--ca-semantic-warning-contrast);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      text-align: center;
    }
    .ca-shell-context[data-elevated] .ca-shell-context__button {
      box-shadow: inset 0 0 0 var(--ca-border-width-strong) var(--ca-semantic-warning-fill, var(--ca-semantic-warning));
    }

    /* In the mobile header (at its end, or as an app's `mobileTitle`): one line, the band beside it as a pill. */
    :global(:is(.ca-mobile-header__title, .ca-mobile-header__trailing)) .ca-shell-context {
      flex-direction: row;
      align-items: center;
      width: auto;
    }
    :global(:is(.ca-mobile-header__title, .ca-mobile-header__trailing)) .ca-shell-context__caption { display: none; }
    :global(:is(.ca-mobile-header__title, .ca-mobile-header__trailing)) .ca-shell-context__button {
      width: auto;
      padding-inline: var(--ca-space-1);
    }
    :global(:is(.ca-mobile-header__title, .ca-mobile-header__trailing)) .ca-shell-context__band { flex: none; }
    :global(.ca-mobile-header__title) .ca-shell-context__button { font-family: var(--ca-font-display); }
    /* At the end the page title keeps the room: the name is cut short, whole in the button's name. */
    :global(.ca-mobile-header__trailing) .ca-shell-context__label { max-width: calc(var(--ca-space-16) * 2); }

    /* In the rail only the mark fits; without a mark the chevron stays, so the control is never empty. */
    :global(.ca-rail__top) .ca-shell-context__text,
    :global(.ca-rail__top) .ca-shell-context__button:has(.ca-shell-context__mark) > :global(.ca-shell-context__chevron),
    :global(.ca-rail__top) .ca-shell-context__band { display: none; }
    :global(.ca-rail__top) .ca-shell-context__button { justify-content: center; padding: var(--ca-space-1); }
}
</style>
