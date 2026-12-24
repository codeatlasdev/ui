<script lang="ts">
  /**
   * RecordHeader: the header of one record inside a pane (a detail column, a drawer, a `MasterDetail` detail):
   * the human title, one meta line, a copyable id, one primary action and a "More actions" menu. A page's
   * header is `Screen`, `PageShell` or `RouteHeader`; this one sits in a region of the page.
   *
   *   <RecordHeader title="Nightly import" id="run_8f2c41">
   *     {#snippet meta()}<StatusChip status="success" label="Succeeded" /> · v12{/snippet}
   *     {#snippet primary()}<Button variant="filled" size="sm">Re-run</Button>{/snippet}
   *     {#snippet more()}<DropdownMenuItem>Download log</DropdownMenuItem>{/snippet}
   *   </RecordHeader>
   */
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { Ellipsis } from '@lucide/svelte';
  import { common } from '../../i18n/groups/common.js';
  import { screen } from '../../i18n/groups/screen.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import IconButton from '../Button/IconButton.svelte';
  import CopyButton from '../CopyButton/CopyButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';

  /** Other attributes go to the root `<header>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'class' | 'children'> {
    /** The human title of the record (never its id). */
    title: string;
    /** Heading level of the title. @default 2 */
    level?: 2 | 3 | 4 | 5 | 6;
    /** The record's id, in monospace beside a copy button; metadata, never the title. */
    id?: string;
    /** One line of facts under the title: status, version, date. */
    meta?: Snippet;
    /** The one prominent action, at the end of the header. */
    primary?: Snippet;
    /** `DropdownMenuItem`s of the "More actions" menu, after the primary action. */
    more?: Snippet;
    /** Accessible name of the "More actions" button. Defaults to the localized "More actions". */
    moreLabel?: string;
    class?: string;
  }

  let { title, level = 2, id, meta, primary, more, moreLabel, class: className = '', ...rest }: Props = $props();

  const t = useMessages(common, screen);
</script>

<header {...rest} class="ca-record-header {className}">
  <div class="ca-record-header__main">
    <div class="ca-record-header__heading">
      <svelte:element this={`h${level}`} class="ca-record-header__title">{title}</svelte:element>
      {#if id}
        <span class="ca-record-header__id">
          {id}
          <CopyButton value={id} label="" size="sm" tone="neutral" aria-label="{t().common.copy} {id}" />
        </span>
      {/if}
    </div>
    {#if meta}<p class="ca-record-header__meta">{@render meta()}</p>{/if}
  </div>
  {#if primary || more}
    <div class="ca-record-header__actions">
      {@render primary?.()}
      {#if more}
        <DropdownMenu align="end">
          {#snippet triggerChild(props)}
            <IconButton {...props} variant="ghost" size="sm" aria-label={moreLabel ?? t().screen.more}><Ellipsis size={16} /></IconButton>
          {/snippet}
          {@render more()}
        </DropdownMenu>
      {/if}
    </div>
  {/if}
</header>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  /* Wraps: on a narrow pane the actions go under the title instead of squeezing it. */
  .ca-record-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--ca-space-2) var(--ca-space-4);
    min-width: 0;
  }
  .ca-record-header__main { flex: 1 1 var(--ca-record-header-main-basis, 16rem); min-width: 0; }
  .ca-record-header__heading {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--ca-space-1) var(--ca-space-2);
  }
  .ca-record-header__title {
    margin: 0;
    min-width: 0;
    font-size: var(--ca-font-size-h6);
    font-weight: var(--ca-font-weight-semibold);
    line-height: var(--ca-line-height-snug);
    color: var(--ca-text-primary);
    overflow-wrap: anywhere;
  }
  .ca-record-header__id {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-1);
    min-width: 0;
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
    overflow-wrap: anywhere;
  }
  .ca-record-header__meta {
    margin: var(--ca-space-1) 0 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ca-space-1) var(--ca-space-2);
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-secondary);
  }
  .ca-record-header__actions {
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    flex: none;
  }
}
</style>
