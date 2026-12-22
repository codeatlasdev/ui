<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';

  /** Other attributes go to the `<span>`; a `role` replaces the default `status` (e.g. `role="none"` in a table of chips). */
  interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
    status: 'success' | 'warning' | 'error' | 'info' | 'neutral';
    label: string;
    class?: string;
    /** Loading placeholder: the chip keeps its loaded box (pass the label you expect), hidden and busy (#1068). */
    skeleton?: boolean;
  }

  let { status, label, skeleton = false, class: className = '', ...rest }: Props = $props();
</script>

<span role="status" {...rest} class="ca-status-chip ca-status-chip--{status} {className}" data-skeleton={skeleton ? '' : undefined} aria-busy={skeleton ? 'true' : undefined}>
  <span class="ca-status-chip__label">{label}</span>
</span>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-status-chip {
      display: inline-flex;
      align-items: center;
      min-height: calc(var(--ca-space-5) + var(--ca-space-0-5));
      border-radius: var(--ca-radius-pill);
      padding: var(--ca-space-0-5) var(--ca-space-2);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-medium);
      line-height: var(--ca-line-height-snug);
      /* One line when it fits. In a cell narrower than the label, or under a larger text size or the spacing of
         WCAG 1.4.12, the label wraps and the pill grows: the pill never cuts its text (#1232, #1619). */
      flex: none;
      max-width: 100%;
      min-width: 0;
    }

    .ca-status-chip__label {
      min-width: 0;
      /* Not `anywhere`: the chip's smallest width would be one letter, and a table would take the rest (#2241). */
      overflow-wrap: break-word;
    }

    .ca-status-chip--success {
      color: var(--ca-semantic-success-fg, var(--ca-semantic-success));
      background: var(--ca-semantic-success-muted, color-mix(in oklab, var(--ca-semantic-success) 8%, transparent));
    }

    .ca-status-chip--warning {
      color: var(--ca-semantic-warning-fg, var(--ca-semantic-warning));
      background: var(--ca-semantic-warning-muted, color-mix(in oklab, var(--ca-semantic-warning) 8%, transparent));
    }

    .ca-status-chip--error {
      color: var(--ca-semantic-error-fg, var(--ca-semantic-error));
      background: var(--ca-semantic-error-muted, color-mix(in oklab, var(--ca-semantic-error) 8%, transparent));
    }

    .ca-status-chip--info {
      color: var(--ca-semantic-info-fg, var(--ca-semantic-info));
      background: var(--ca-semantic-info-muted, color-mix(in oklab, var(--ca-semantic-info) 8%, transparent));
    }

    .ca-status-chip--neutral {
      color: var(--ca-text-secondary);
      background: var(--ca-action-hover);
    }
}
</style>
