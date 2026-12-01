<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import type { PromptSuggestion } from './chat.js';
  const t = useMessages(aiChat);

  /**
   * PromptSuggestions: chips with ready-made questions for an empty chat. The app passes the list for
   * the screen it is on; the kit gives each chip a touch-sized target, a focus ring and the `disabled`
   * state while an answer streams (no click, no Tab stop). Without items it renders nothing.
   *
   * Usage:
   *   <PromptSuggestions items={[{ label: 'Budget', prompt: 'Show my budget' }]} onpick={send} disabled={busy} />
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'aria-label'> {
    items: readonly PromptSuggestion[];
    disabled?: boolean;
    /** Called once with the prompt of the chosen chip. */
    onpick?: (prompt: string) => void;
    /** Name of the group. Default: localized "Suggestions". */
    label?: string;
    class?: string;
  }
  let { items, disabled = false, onpick, label, class: className = '', ...rest }: Props = $props();
</script>

{#if items.length > 0}
  <div {...rest} class="ca-suggestions {className}" role="group" aria-label={label ?? t().aiChat.suggestions.label}>
    {#each items as item, i (i)}
      {@const Icon = item.icon}
      <button type="button" class="ca-suggestion" {disabled} onclick={() => onpick?.(item.prompt)}>
        {#if Icon}<Icon size={16} stroke-width={2} />{/if}
        {item.label}
      </button>
    {/each}
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-suggestions { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); }
    .ca-suggestion {
      display: inline-flex;
      align-items: center;
      gap: var(--ca-space-1-5);
      min-block-size: var(--ca-space-8);
      padding: var(--ca-space-1-5) var(--ca-space-3-5);
      border: var(--ca-border-width) solid var(--ca-outline-subtle);
      border-radius: var(--ca-radius-pill);
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      text-align: start;
      transition: background var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-suggestion:hover:not(:disabled) { background: var(--ca-action-hover); }
    .ca-suggestion:disabled { color: var(--ca-text-disabled); border-color: var(--ca-outline-default); cursor: default; }
    @media (pointer: coarse) {
      .ca-suggestion { min-block-size: var(--ca-touch-target); }
    }
    @media (prefers-reduced-motion: reduce) { .ca-suggestion { transition: none; } }
}
</style>
