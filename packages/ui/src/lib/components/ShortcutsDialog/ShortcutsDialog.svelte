<script lang="ts">
  import { onMount } from 'svelte';
  import type { ComponentProps } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { hotkeys as hotkeyMessages } from '../../i18n/groups/hotkeys.js';
  import { shortcut as shortcutGroup } from '../../i18n/groups/shortcut.js';
  import { hotkeys } from '../../stores/hotkeys.svelte.js';
  import { formatShortcut, isApplePlatform } from '../../utils/shortcut.js';
  import Dialog from '../Dialog/Dialog.svelte';
  import Kbd from '../Kbd/Kbd.svelte';
  const t = useMessages(hotkeyMessages);
  const names = useMessages(shortcutGroup);

  /**
   * ShortcutsDialog: the "keyboard shortcuts" help, generated from `hotkeys` (what is registered right now,
   * grouped by scope, with this platform's keycaps). A hotkey without a `description` is not listed.
   */
  interface Props extends Omit<ComponentProps<typeof Dialog>, 'open' | 'scopeLabels' | 'title' | 'class' | 'size' | 'children'> {
    /** Bindable. Whether the dialog is open. */
    open?: boolean;
    /** Heading text per scope name (`{ global: "Everywhere", composer: "Writing" }`). A scope without one shows its name; `global` its translation. */
    scopeLabels?: Record<string, string>;
    /** Replaces the localized title. */
    title?: string;
    class?: string;
  }
  let { open = $bindable(false), scopeLabels = {}, title, class: className = '', ...rest }: Props = $props();

  // After mount: the server cannot know the platform, and a guess would flip the keycaps during hydration.
  let apple = $state(false);
  onMount(() => { apple = isApplePlatform(); });

  const groups = $derived.by(() => {
    const byScope = new Map<string, { keys: string; description: string }[]>();
    for (const h of hotkeys.list) {
      if (!h.description) continue;
      byScope.set(h.scope, [...(byScope.get(h.scope) ?? []), { keys: h.keys, description: h.description }]);
    }
    return [...byScope].map(([scope, rows]) => ({
      scope,
      label: (Object.hasOwn(scopeLabels, scope) ? scopeLabels[scope] : undefined) ?? (scope === 'global' ? t().hotkeys.global : scope),
      rows: rows.map((r) => ({ ...r, fmt: formatShortcut(r.keys, apple, names().shortcut) })),
    }));
  });
</script>

<Dialog {...rest} bind:open title={title ?? t().hotkeys.title} size="sm" class="ca-shortcuts {className}">
  {#if groups.length === 0}
    <p class="ca-shortcuts__empty">{t().hotkeys.empty}</p>
  {:else}
    {#each groups as group (group.scope)}
      <section class="ca-shortcuts__group">
        <h3 class="ca-shortcuts__heading">{group.label}</h3>
        <ul class="ca-shortcuts__list">
          {#each group.rows as row (row.keys + row.description)}
            <li class="ca-shortcuts__row">
              <span>{row.description}</span>
              <Kbd><span aria-hidden="true">{row.fmt.text}</span><span class="ca-sr-only">{row.fmt.spoken}</span></Kbd>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {/if}
</Dialog>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-shortcuts__group + .ca-shortcuts__group { margin-top: var(--ca-space-4); }

    .ca-shortcuts__heading {
      margin: 0 0 var(--ca-space-2);
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-secondary);
    }

    .ca-shortcuts__list { list-style: none; margin: 0; padding: 0; }

    .ca-shortcuts__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-space-4);
      padding: var(--ca-space-1-5) 0;
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
      font-size: var(--ca-font-size-body2);
    }
    .ca-shortcuts__row:last-child { border-bottom: none; }

    .ca-shortcuts__empty {
      margin: 0;
      color: var(--ca-text-hint);
      font-size: var(--ca-font-size-body2);
    }
}
</style>
