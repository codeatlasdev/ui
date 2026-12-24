<script lang="ts" module>
  import type { Risk } from './consent.js';

  export interface Permission {
    id: string | number;
    label: string;
    /** A plain sentence on what this lets the app do. */
    description?: string;
    risk: Risk;
  }
</script>

<script lang="ts">
  import { ShieldAlert, ShieldCheck, TriangleAlert } from '@lucide/svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import Badge from '../components/Badge/Badge.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { consentScreen } from '../i18n/groups/consentScreen.js';
  const t = useMessages(consentScreen);

  /**
   * PermissionList: what the app asks for, one row each, with its risk in an icon, a colour and words
   * (never colour alone), and a human sentence on what it lets the app do.
   *
   * <PermissionList items={[{ id: "read", label: "Read your projects", risk: "low" }]} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLUListElement>, 'class' | 'children'> {
    items: Permission[];
    class?: string;
  }
  let { items, class: className = '', ...rest }: Props = $props();

  const ICON = { low: ShieldCheck, medium: TriangleAlert, high: ShieldAlert } as const;
  const TONE = { low: 'success', medium: 'warning', high: 'danger' } as const;
</script>

<ul {...rest} class="ca-perms {className}">
  {#each items as item (item.id)}
    {@const risk = Object.hasOwn(ICON, item.risk) ? item.risk : 'high'}
    {@const Icon = ICON[risk]}
    <li class="ca-perms__item" data-risk={item.risk}>
      <span class="ca-perms__icon" aria-hidden="true"><Icon size={20} stroke-width={2} /></span>
      <span class="ca-perms__body">
        <span class="ca-perms__label">{item.label}</span>
        {#if item.description}<span class="ca-perms__desc">{item.description}</span>{/if}
      </span>
      <Badge tone={TONE[risk]} subtle class="ca-perms__risk">{t().consentScreen.risk[risk]}</Badge>
    </li>
  {/each}
</ul>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-perms) { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ca-space-2); }
  :global(.ca-perms__item) {
    display: flex;
    gap: var(--ca-space-3);
    align-items: flex-start;
    padding: var(--ca-space-3);
    border: var(--ca-border-width) solid var(--ca-outline-subtle);
    border-radius: var(--ca-radius-md);
  }
  :global(.ca-perms__icon) { flex: none; display: flex; margin-block-start: var(--ca-space-0-5); }
  :global(.ca-perms__item[data-risk="low"] .ca-perms__icon) { color: var(--ca-semantic-success); }
  :global(.ca-perms__item[data-risk="medium"] .ca-perms__icon) { color: var(--ca-semantic-warning); }
  :global(.ca-perms__item[data-risk="high"] .ca-perms__icon) { color: var(--ca-semantic-error); }
  :global(.ca-perms__body) { flex: 1; min-inline-size: 0; display: grid; gap: var(--ca-space-0-5); }
  :global(.ca-perms__label) { font-weight: var(--ca-font-weight-medium); }
  :global(.ca-perms__desc) { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  :global(.ca-perms__risk) { flex: none; }
  @media (forced-colors: active) {
    :global(.ca-perms__item) { border-color: CanvasText; }
  }
}
</style>
