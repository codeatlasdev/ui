<script lang="ts">
  import { devContrast } from '../../utils/dev-contrast.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { alert } from '../../i18n/groups/alert.js';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { CheckCircle2, AlertTriangle, XCircle, Info, X } from '@lucide/svelte';
  import '../dismiss-button.css';
  const t = useMessages(alert);

  /**
   * Other attributes go to the root `<div>`; a `role` or `aria-live` replaces the default `alert` / `polite`
   * (e.g. `role="note"` for a notice that is on the page from the start).
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'title'> {
    severity: 'success' | 'warning' | 'error' | 'info';
    title?: string;
    /** `inline` (default) is a card in the flow; `banner` spans its container edge to edge, square, for a page-wide notice (maintenance, trial ending) at the top of a page or shell. */
    variant?: 'inline' | 'banner';
    closable?: boolean;
    /**
     * `quiet` (the default with `look: "calm"`): a card surface and primary text, the severity on the stripe and the icon only. `tinted`: the
     * whole card takes the severity tint, for a page-level error. A summary with a heading and figures is a `Card`
     * with `PropertyList` or `KpiCard`, never an Alert.
     */
    tone?: 'quiet' | 'tinted';
    onclose?: () => void;
    class?: string;
    children?: Snippet;
  }

  let { severity, title, variant = 'inline', closable = false, tone, onclose, class: className = '', children, ...rest }: Props = $props();

  const icons = {
    success: CheckCircle2,
    warning: AlertTriangle,
    error: XCircle,
    info: Info,
  };

  let Icon = $derived(icons[severity]);
</script>

<div role="alert" aria-live="polite" {...rest} class={['ca-alert', `ca-alert--${severity}`, className, { 'ca-alert--banner': variant === 'banner', 'ca-alert--quiet': tone === 'quiet', 'ca-alert--tinted': tone === 'tinted' }]} {@attach devContrast('Alert')}>
  <div class="ca-alert__bar" aria-hidden="true"></div>
  <span class="ca-alert__icon" aria-hidden="true">
    <Icon size={18} stroke-width={2} />
  </span>
  <div class="ca-alert__body">
    {#if title}
      <p class="ca-alert__title">{title}</p>
    {/if}
    <div class="ca-alert__content">
      {@render children?.()}
    </div>
  </div>
  {#if closable}
    <button
      class="ca-alert__close"
      type="button"
      aria-label={t().alert.dismiss}
      onclick={onclose}
    >
      <X size={16} />
    </button>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-alert {
      display: flex;
      flex-direction: row;
      align-items: flex-start;
      gap: var(--ca-space-2-5);
      padding: var(--ca-space-3) var(--ca-space-3) var(--ca-space-3) var(--ca-space-4);
      border-radius: var(--ca-radius-md);
      position: relative;
      overflow: hidden;
      border: var(--ca-border-width) solid var(--ca-alert-border-color);
      box-shadow: var(--ca-alert-shadow);
    }

    /* Banner: page-wide, square, the severity border on the bottom edge only, padding aligned with the page. */
    .ca-alert--banner {
      width: 100%;
      border-radius: 0;
      border-width: 0 0 var(--ca-border-width);
      box-shadow: none;
      align-items: center;
      padding-inline: var(--ca-page-px);
    }
    .ca-alert--banner .ca-alert__bar {
      display: none;
    }
    @media (max-width: 599.98px) {
      .ca-alert--banner { padding-inline: var(--ca-page-px-sm); }
    }

    .ca-alert__bar {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: var(--ca-space-1);
      border-radius: var(--ca-radius-xs) 0 0 var(--ca-radius-xs);
    }

    .ca-alert__icon {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      margin-top: var(--ca-border-width);
    }

    .ca-alert__body {
      flex: 1;
      min-width: 0;
    }

    .ca-alert__title {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-semibold);
      margin: 0 0 var(--ca-space-0-5);
    }

    .ca-alert__content {
      font-size: var(--ca-font-size-body2);
      line-height: var(--ca-line-height-relaxed);
    }


    .ca-alert--quiet { --ca-alert-tint: 0%; }
    .ca-alert--tinted { --ca-alert-tint: 100%; }
    /* `--ca-alert-tint` mixes from the quiet card (0%) to the severity tint (100%). */
    .ca-alert {
      background: color-mix(in oklab, var(--al-muted) var(--ca-alert-tint, calc(100% - var(--ca-calm, 0%))), var(--ca-surface-raised));
      border-color: color-mix(in oklab, color-mix(in oklab, var(--al-tone) 20%, transparent) var(--ca-alert-tint, calc(100% - var(--ca-calm, 0%))), var(--ca-outline-subtle));
      color: color-mix(in oklab, var(--al-fg) var(--ca-alert-tint, calc(100% - var(--ca-calm, 0%))), var(--ca-text-primary));
    }
    .ca-alert__bar { background: var(--al-tone); }
    .ca-alert__icon { color: var(--al-tone); }
    .ca-alert--success {
      --al-tone: var(--ca-semantic-success);
      --al-muted: var(--ca-semantic-success-muted, color-mix(in oklab, var(--ca-semantic-success) 8%, var(--ca-alert-surface)));
      --al-fg: var(--ca-semantic-success-fg, var(--ca-text-primary));
    }
    .ca-alert--warning {
      --al-tone: var(--ca-semantic-warning);
      --al-muted: var(--ca-semantic-warning-muted, color-mix(in oklab, var(--ca-semantic-warning) 8%, var(--ca-alert-surface)));
      --al-fg: var(--ca-semantic-warning-fg, var(--ca-text-primary));
    }
    .ca-alert--error {
      --al-tone: var(--ca-semantic-error);
      --al-muted: var(--ca-semantic-error-muted, color-mix(in oklab, var(--ca-semantic-error) 8%, var(--ca-alert-surface)));
      --al-fg: var(--ca-semantic-error-fg, var(--ca-text-primary));
    }
    .ca-alert--info {
      --al-tone: var(--ca-semantic-info);
      --al-muted: var(--ca-semantic-info-muted, color-mix(in oklab, var(--ca-semantic-info) 8%, var(--ca-alert-surface)));
      --al-fg: var(--ca-semantic-info-fg, var(--ca-text-primary));
    }
}
</style>
