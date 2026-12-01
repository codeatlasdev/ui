<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { Eye, Pencil, Send, Trash2 } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import Badge from '../Badge/Badge.svelte';
  import type { ToolRisk } from './chat.js';
  const t = useMessages(aiChat);

  /**
   * RiskBadge: how much a tool call changes the world, in words, an icon and a colour (never colour
   * alone): reads, changes, sends to others, deletes. Standard for an approval card and a permission list.
   */
  interface Props extends Omit<ComponentProps<typeof Badge>, 'risk' | 'class' | 'tone' | 'subtle' | 'children'> {
    risk: ToolRisk;
    class?: string;
  }
  let { risk, class: className = '', ...rest }: Props = $props();

  const TONE = { read: 'info', write: 'warning', send: 'brand', delete: 'danger' } as const;
  const ICON = { read: Eye, write: Pencil, send: Send, delete: Trash2 } as const;
  const Icon = $derived(ICON[risk]);
</script>

<Badge {...rest} tone={TONE[risk]} subtle class="ca-risk ca-risk--{risk} {className}">
  <Icon size={12} stroke-width={2} aria-hidden="true" />
  {t().aiChat.risk[risk]}
</Badge>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-risk) { gap: var(--ca-space-1); }
    :global(.ca-risk > svg) { flex: none; }
}
</style>
