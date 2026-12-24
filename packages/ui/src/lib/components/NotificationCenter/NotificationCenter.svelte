<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import { onMount, type Snippet, untrack } from 'svelte';
  import { Archive, Bell } from '@lucide/svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { notificationBell } from '../../i18n/groups/notificationBell.js';
  import { notificationCenter } from '../../i18n/groups/notificationCenter.js';
  import { announce } from '../../utils/announce.js';
  import { cueFor, type SoundProp } from '../../utils/sound-bus.js';
  import { emitAfterGesture, unlockOnGesture } from '../../utils/sound-gesture.js';
  import Badge from '../Badge/Badge.svelte';
  import Button from '../Button/Button.svelte';
  import type { NotificationItem } from '../NotificationBell/NotificationBell.svelte';
  import Popover from '../Popover/Popover.svelte';
  import Tabs from '../Tabs/Tabs.svelte';
  import TabsContent from '../Tabs/TabsContent.svelte';
  import TabsList from '../Tabs/TabsList.svelte';
  import TabsTrigger from '../Tabs/TabsTrigger.svelte';
  const bell = useMessages(notificationBell);
  const t = useMessages(notificationCenter);

  export type NotificationFilter = 'all' | 'unread' | 'archived';

  /** A `NotificationBell` item that can also be archived. */
  export interface NotificationCenterItem extends NotificationItem {
    /** Out of "All" and "Unread", listed under "Archived". */
    archived?: boolean;
  }

  /**
   * NotificationCenter: the inbox behind a bell. Tabs (all, unread, archived), "mark all read", archive per row,
   * a `settings` slot for your own toggles (sound, desktop alerts), and a cue when a new notification lands, played
   * only after the user has made a gesture. A popover from 900px, a bottom sheet below it. It owns no data: change
   * `notifications` in `onread`, `onmarkall` and `onarchive`, and the counter follows.
   */
  interface Props {
    notifications?: NotificationCenterItem[];
    /** Bindable. The tab: `all` and `unread` hide archived rows, `archived` shows only them. @default 'all' */
    filter?: NotificationFilter;
    /** Bindable. Whether the panel is open. */
    open?: boolean;
    /** The user pressed an unread row (or its link). */
    onread?: (id: string) => void;
    /** "Mark all read" was pressed. */
    onmarkall?: () => void;
    /** The archive button of a row was pressed. */
    onarchive?: (id: string) => void;
    /** The cue played when a new unread notification arrives while this is mounted: `true` is `notify`, a name replaces it. Silent until the user has made a gesture, and needs `@codeatlasdev/ui/sound`. */
    sound?: SoundProp;
    /** Your own controls under the list (a sound switch, desktop alerts). */
    settings?: Snippet;
    /** The badge shows `max+` above this count. @default 99 */
    max?: number;
    class?: string;
  }

  let {
    notifications = [],
    filter = $bindable('all'),
    open = $bindable(false),
    onread,
    onmarkall,
    onarchive,
    sound,
    settings,
    max = 99,
    class: className = '',
  }: Props = $props();

  const live = $derived(notifications.filter((n) => !n.archived));
  const unread = $derived(live.filter((n) => !n.read).length);
  const archivedCount = $derived(notifications.length - live.length);
  const rows = $derived(
    filter === 'archived'
      ? notifications.filter((n) => n.archived)
      : filter === 'unread'
        ? live.filter((n) => !n.read)
        : live
  );

  // Announce the counter like the bell does, and play the cue for an unread arrival (never for the first list).
  let lastUnread = untrack(() => unread);
  const seen = new Set(untrack(() => notifications.map((n) => n.id)));
  $effect(() => {
    const next = unread;
    const fresh = notifications.filter((n) => !seen.has(n.id) && !n.read && !n.archived);
    for (const n of notifications) seen.add(n.id);
    untrack(() => {
      if (next !== lastUnread) announce(bell().notificationBell.label(next));
      lastUnread = next;
      const cue = fresh.length ? cueFor(sound, 'notify') : undefined;
      if (cue) emitAfterGesture(cue);
    });
  });
  onMount(() => { if (sound) unlockOnGesture(); });
  const emptyText = $derived(
    filter === 'archived' ? t().notificationCenter.nothingArchived
      : filter === 'unread' ? t().notificationCenter.allCaughtUp
        : bell().notificationBell.empty
  );
</script>

{#snippet list(close: () => void)}
  {#if rows.length === 0}
    <p class="ca-notif-center__empty">{emptyText}</p>
  {:else}
    <ul class="ca-notif-center__list">
      {#each rows as n (n.id)}
        <li class={['ca-notif-center__item', { 'ca-notif-center__item--unread': !n.read }]}>
          {#snippet content()}
            <span class={['ca-notif-center__dot', { 'ca-notif-center__dot--on': !n.read }]} aria-hidden="true"></span>
            <span class="ca-notif-center__body">
              <span class="ca-notif-center__title">{n.title}</span>
              {#if n.body}<span class="ca-notif-center__text">{n.body}</span>{/if}
              {#if n.time}<span class="ca-notif-center__time">{n.time}</span>{/if}
            </span>
          {/snippet}
          {#if n.href}
            <a class="ca-notif-center__row" href={linkUrl(n.href, 'NotificationCenter')} onclick={() => { if (!n.read) onread?.(n.id); close(); }}>{@render content()}</a>
          {:else}
            <button type="button" class="ca-notif-center__row" onclick={() => { if (!n.read) onread?.(n.id); }}>{@render content()}</button>
          {/if}
          {#if !n.archived}
            <button
              type="button"
              class="ca-notif-center__archive"
              aria-label={t().notificationCenter.archive(n.title)}
              onclick={() => onarchive?.(n.id)}
            >
              <Archive size={16} stroke-width={1.8} aria-hidden="true" />
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}

<Popover
  bind:open
  mobile="sheet"
  side="bottom"
  align="end"
  title={bell().notificationBell.title}
  label={bell().notificationBell.title}
  class="ca-notif-center {className}"
>
  {#snippet triggerChild(props)}
    <button type="button" class="ca-notif-center__trigger" aria-label={bell().notificationBell.label(unread)} {...props}>
      <Badge count={unread || undefined} {max} color="error">
        <Bell size={20} stroke-width={1.8} aria-hidden="true" />
      </Badge>
    </button>
  {/snippet}
  {#snippet children({ close })}
    <Tabs bind:value={filter}>
      <div class="ca-notif-center__header">
        <TabsList aria-label={t().notificationCenter.tabs}>
          <TabsTrigger value="all">{t().notificationCenter.all}</TabsTrigger>
          <TabsTrigger value="unread">{t().notificationCenter.unread} ({unread})</TabsTrigger>
          <TabsTrigger value="archived">{t().notificationCenter.archived} ({archivedCount})</TabsTrigger>
        </TabsList>
        {#if unread > 0}
          <Button variant="ghost" size="sm" onclick={() => onmarkall?.()}>
            {bell().notificationBell.markAll}
          </Button>
        {/if}
      </div>
      <TabsContent value={filter}>{@render list(close)}</TabsContent>
    </Tabs>
    {#if settings}<div class="ca-notif-center__settings">{@render settings()}</div>{/if}
  {/snippet}
</Popover>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-notif-center__trigger {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-control-height);
      height: var(--ca-control-height);
      padding: 0;
      border: none;
      border-radius: var(--ca-radius-control);
      background: none;
      color: var(--ca-text-secondary);
      transition: background var(--ca-paint-fast) var(--ca-ease-standard),
                  color var(--ca-paint-fast) var(--ca-ease-standard);
    }
    .ca-notif-center__trigger:hover {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }

    /* The panel: no padding of its own (the rows and the header bring theirs), 380px wide, never wider than the viewport. */
    :global(.ca-popover-content.ca-notif-center) {
      --ca-popover-padding: 0;
      --ca-popover-max-width: var(--ca-notif-center-width, 380px);
      width: calc(100vw - var(--ca-space-4));
      max-width: var(--ca-popover-max-width);
      --ca-notif-center-max-height: 520px;
      max-height: min(var(--ca-notif-center-max-height), var(--ca-available-height, var(--ca-notif-center-max-height)));
      overflow-y: auto;
    }

    .ca-notif-center__header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--ca-space-2);
      padding: var(--ca-space-3);
      border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle);
    }

    .ca-notif-center__list { list-style: none; margin: 0; padding: 0; }

    .ca-notif-center__item {
      display: flex;
      align-items: flex-start;
      border-radius: var(--ca-radius-sm);
    }

    .ca-notif-center__row {
      display: flex;
      align-items: flex-start;
      gap: var(--ca-space-2-5);
      flex: 1;
      min-width: 0;
      box-sizing: border-box;
      padding: var(--ca-space-2-5);
      border: none;
      border-radius: var(--ca-radius-sm);
      background: none;
      color: inherit;
      font: inherit;
      text-align: start;
      text-decoration: none;
    }
    .ca-notif-center__row:hover,
    .ca-notif-center__row:focus-visible { background: var(--ca-action-hover); }

    .ca-notif-center__dot {
      flex-shrink: 0;
      width: var(--ca-space-2);
      height: var(--ca-space-2);
      margin-top: var(--ca-space-1-5);
      border-radius: var(--ca-radius-round);
      background: var(--ca-brand-main);
      opacity: 0;
    }
    .ca-notif-center__dot--on { opacity: 1; }

    .ca-notif-center__body {
      display: flex;
      flex: 1;
      min-width: 0;
      flex-direction: column;
      gap: var(--ca-space-0-5);
    }
    .ca-notif-center__title {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      color: var(--ca-text-primary);
    }
    .ca-notif-center__item--unread .ca-notif-center__title { font-weight: var(--ca-font-weight-semibold); }
    .ca-notif-center__text {
      font-size: var(--ca-font-size-caption);
      line-height: var(--ca-line-height-body);
      color: var(--ca-text-secondary);
      overflow-wrap: anywhere;
    }
    .ca-notif-center__time {
      font-size: var(--ca-font-size-micro);
      color: var(--ca-text-hint);
    }

    .ca-notif-center__archive {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-control-height-sm);
      height: var(--ca-control-height-sm);
      margin: var(--ca-space-1);
      padding: 0;
      border: none;
      border-radius: var(--ca-radius-control);
      background: none;
      color: var(--ca-text-secondary);
    }
    .ca-notif-center__archive:hover,
    .ca-notif-center__archive:focus-visible {
      background: var(--ca-action-hover);
      color: var(--ca-text-primary);
    }
    @media (pointer: coarse) {
      .ca-notif-center__archive {
        width: var(--ca-touch-target);
        height: var(--ca-touch-target);
        margin: 0;
      }
    }

    .ca-notif-center__empty {
      margin: 0;
      padding: var(--ca-space-8) var(--ca-space-4);
      text-align: center;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-hint);
    }

    .ca-notif-center__settings {
      padding: var(--ca-space-3);
      border-top: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
}
</style>
