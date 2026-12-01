<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { docs } from '../../i18n/groups/docs.js';
  import type { ComponentProps, Snippet } from 'svelte';
  import Alert from '../Alert/Alert.svelte';
  const t = useMessages(docs);

  /**
   * Callout: aside block for docs prose. Thin vocabulary layer over `Alert`:
   * note (info), tip (success), caution (warning), danger (error).
   * Keep to two per page.
   */
  type CalloutType = 'note' | 'tip' | 'caution' | 'danger';

  /** Other attributes go to the root `<Alert>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof Alert>, 'type' | 'title' | 'class' | 'children' | 'severity'> {
    type?: CalloutType;
    /** Overrides the default title ("Note", "Tip", "Caution", "Danger"). */
    title?: string;
    class?: string;
    children?: Snippet;
  }

  let { type = 'note', title, class: className = '', children, ...rest }: Props = $props();

  const severity = { note: 'info', tip: 'success', caution: 'warning', danger: 'error' } as const;
</script>

<Alert {...rest} severity={severity[type]} title={title ?? t().docs.callout[type]} class="ca-callout {className}">
  {@render children?.()}
</Alert>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-callout) {
      margin: var(--ca-space-5) 0;
    }

    /* Prose inside a callout: tighter, and it must not inherit prose block margins. */
    :global(.ca-callout .ca-alert__content > :first-child) { margin-top: 0; }
    :global(.ca-callout .ca-alert__content > :last-child) { margin-bottom: 0; }
    :global(.ca-callout .ca-alert__content p) { margin: var(--ca-space-2) 0; }
}
</style>
