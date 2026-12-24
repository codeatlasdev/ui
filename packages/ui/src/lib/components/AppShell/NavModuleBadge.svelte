<script lang="ts">
  import { DEV } from 'esm-env';
  import type { NavModule } from './types.js';
  import { hasModuleBadge, moduleBadgeText, warnToneLabel } from './types.js';

  interface Props {
    module: NavModule;
  }

  let { module: mod }: Props = $props();

  // A toned badge needs its meaning as text (#1176). DEV comes from esm-env, like Image's checks.
  if (DEV) $effect(() => { if (hasModuleBadge(mod)) warnToneLabel('NavModule', mod); });
</script>

<!-- Decorative: the marker is part of the button's accessible name (moduleName), so it is hidden here. -->
{#if hasModuleBadge(mod)}
  <!-- The count is drawn by CSS, not text: text inside the button joins its visible label ("3 Home"), which the
       name ("Home, 3 unread") cannot contain, and voice control and axe label-in-name fail (#896). -->
  <span class={['ca-nav-module-badge', { 'ca-nav-module-badge--dot': mod.badge === 'dot' }]} data-tone={mod.badgeTone} data-count={moduleBadgeText(mod) || undefined} aria-hidden="true"></span>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-nav-module-badge {
      position: absolute;
      top: var(--ca-space-0-5);
      /* Sits on the icon's top-right corner, inside the button so overflow never clips it. */
      inset-inline-end: var(--ca-space-1);
      /* The tokens of the anchored `Badge` (#2446); unset, the sizes and place of before. */
      min-width: var(--ca-badge-indicator-size, var(--ca-space-4));
      height: var(--ca-badge-indicator-size, var(--ca-space-4));
      translate: var(--ca-badge-indicator-offset, 0%) calc(-1 * var(--ca-badge-indicator-offset, 0%));
      padding: 0 var(--ca-space-1);
      box-sizing: border-box;
      border-radius: var(--ca-radius-round);
      background: color-mix(in oklab, var(--ca-brand-fill) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
      color: color-mix(in oklab, var(--ca-brand-contrast) var(--ca-nav-brand, calc(100% - var(--ca-calm, 0%))), var(--ca-surface-base));
      font-size: var(--ca-badge-indicator-font-size, var(--ca-font-size-nano));
      font-weight: var(--ca-badge-indicator-weight, var(--ca-font-weight-semibold));
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    /* In the bottom bar and its "More" the icon is the box, not a wide button: the count goes past its corner, not over it. */
    :global(:is(.ca-bottom-nav__icon, .ca-bottom-nav__more-icon)) > .ca-nav-module-badge {
      top: calc(var(--ca-space-1-5) * -1);
      inset-inline: 60% auto;
    }
    .ca-nav-module-badge[data-count]::after {
      content: attr(data-count);
    }

    /* Tones (NavModule.badgeTone): a fill and label token pair each; no attribute is brand. */
    .ca-nav-module-badge[data-tone='error'] {
      background: var(--ca-semantic-error-fill);
      color: var(--ca-semantic-error-contrast);
    }
    .ca-nav-module-badge[data-tone='warning'] {
      background: var(--ca-semantic-warning-fill, var(--ca-semantic-warning));
      color: var(--ca-semantic-warning-contrast);
    }
    .ca-nav-module-badge[data-tone='neutral'] {
      background: var(--ca-text-secondary);
      color: var(--ca-surface-base);
    }

    .ca-nav-module-badge--dot {
      min-width: 0;
      width: var(--ca-space-2);
      height: var(--ca-space-2);
      padding: 0;
      box-shadow: 0 0 var(--ca-space-1) var(--ca-glow-primary-strong);
    }
    /* The glow is the brand's: a red, amber or grey dot does not wear it. */
    .ca-nav-module-badge--dot:is([data-tone='error'], [data-tone='warning'], [data-tone='neutral']) {
      box-shadow: none;
    }
}
</style>
