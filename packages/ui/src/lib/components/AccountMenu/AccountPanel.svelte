<script lang="ts">
  import './account-menu.css';
  import { LogOut } from '@lucide/svelte';
  import { setContext, tick } from 'svelte';
  import { MENU_CONTEXT } from '../DropdownMenu/menu-context.js';
  import { menuRows } from './menu-rows.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { accountMenu } from '../../i18n/groups/accountMenu.js';
  import { announce } from '../../utils/announce.js';
  import Avatar from '../Avatar/Avatar.svelte';
  import Button from '../Button/Button.svelte';
  import Kbd from '../Kbd/Kbd.svelte';
  import AccountPickers from './AccountPickers.svelte';
  import { moveRow } from './panel-keys.js';
  import type { AccountMenuItem, AccountPanelProps } from './types.js';
  import { linkUrl } from '../../utils/safe-url.js';
  const t = useMessages(accountMenu);

  let {
    name, email, role, src, presence = $bindable(), headerHref, items = [], context, theme = true, density = false,
    onSignOut, confirmSignOut = false, onNavigate, children, close, onconfirm, focusHeader = false,
  }: AccountPanelProps & {
    close: () => void; // the popover or sheet
    onconfirm: () => void; // `confirmSignOut={true}`: the owner asks in a dialog
    focusHeader?: boolean; // opened by the keyboard: the header takes the focus
  } = $props();

  // 5.2.0 apps pass `DropdownMenuItem`s as `children`: picking one closes the panel as it closed the menu.
  setContext(MENU_CONTEXT, { close: () => close(), closeAll: () => close() });

  let panel = $state<HTMLElement>();
  let asking = $state(false);
  let done = $state<{ message: string; undo: () => void } | null>(null);
  let mark = $state<{ top: number; height: number } | null>(null);

  function follow(e: Event) {
    const row = (e.target as Element).closest<HTMLElement>('[data-row]');
    mark = row ? { top: row.offsetTop, height: row.offsetHeight } : null;
  }

  function pick(item: AccountMenuItem) {
    close();
    const href = linkUrl(item.href);
    if (item.onclick) item.onclick();
    else if (href) (onNavigate ?? ((to: string) => location.assign(to)))(href);
  }
  /** A plain click on a link goes to the router; a modified one opens the browser's tab. */
  function link(e: MouseEvent, item?: AccountMenuItem) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = linkUrl(item?.href ?? headerHref);
    if (item?.onclick || onNavigate) e.preventDefault();
    close();
    if (item?.onclick) item.onclick();
    else if (href) onNavigate?.(href);
  }

  async function finish(message: string, undo: () => void) {
    done = { message, undo };
    announce(`${message}. ${t().accountMenu.undoAvailable}`);
    await tick();
    panel?.querySelector<HTMLElement>('.ca-account-menu__undo')?.focus();
  }
  async function undo() {
    done?.undo();
    done = null;
    announce(t().accountMenu.undone);
    await tick();
    panel?.querySelector<HTMLElement>('.ca-account-menu__context :is(button, a[href], input, [tabindex="0"])')?.focus();
  }

  async function signOut() {
    if (confirmSignOut === 'inline') {
      asking = true;
      await tick();
      panel?.querySelector<HTMLElement>('.ca-account-menu__cancel')?.focus();
      return;
    }
    close();
    if (confirmSignOut) onconfirm();
    else void onSignOut?.();
  }
  async function stay() {
    asking = false;
    await tick();
    panel?.querySelector<HTMLElement>('.ca-account-menu__signout')?.focus();
  }

  /** Heard at the window so Escape answers the question before the layer closes; shortcuts work from anywhere in it. */
  function keys(e: KeyboardEvent) {
    if (!panel?.contains(e.target as Node)) return;
    if (e.key === 'Escape' && asking) {
      e.preventDefault();
      void stay();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).matches('[role^=menuitem]')) {
      e.preventDefault();
      return void (e.target as HTMLElement).click();
    }
    if (moveRow(e, panel) || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).matches('input, textarea')) return;
    const item = items.find((i) => i.shortcut?.toLowerCase() === e.key.toLowerCase());
    if (!item) return;
    e.preventDefault();
    pick(item);
  }

  const header = (node: HTMLElement) => {
    if (focusHeader) requestAnimationFrame(() => node.focus({ preventScroll: true }));
  };
</script>

<svelte:window onkeydowncapture={keys} />

{#snippet row(item: AccountMenuItem)}
  {#if item.icon}<item.icon size={18} />{/if}
  <span class="ca-account-menu__label">{item.label}</span>
  {#if item.shortcut}<Kbd class="ca-account-menu__shortcut" aria-hidden="true">{item.shortcut}</Kbd>{/if}
{/snippet}

{#snippet identity()}
  <Avatar {src} alt={name} decorative size="md" />
  <span class="ca-account-menu__who">
    <span class="ca-account-menu__name">{name}</span>
    {#if role}<span class="ca-account-menu__role">{role}</span>{/if}
    {#if email}<span class="ca-account-menu__email">{email}</span>{/if}
  </span>
{/snippet}

<div
  bind:this={panel}
  class="ca-account-menu__panel"
  role="presentation"
  {@attach (node) => void node.classList.toggle('ca-account-menu__sheet', !!node.closest('.ca-sheet'))}
  onpointerover={follow}
  onfocusin={follow}
  onpointerleave={() => (mark = null)}
>
  <div
    class="ca-account-menu__highlight"
    aria-hidden="true"
    data-shown={mark ? '' : undefined}
    style="--ca-account-menu-mark-y:{mark?.top ?? 0}px;--ca-account-menu-mark-h:{mark?.height ?? 0}px"
  ></div>
  {#if headerHref}
    <a class="ca-account-menu__identity ca-account-menu__head" href={linkUrl(headerHref)} data-row="" onclick={link} {@attach header}>{@render identity()}</a>
  {:else}
    <div class="ca-account-menu__identity ca-account-menu__head" tabindex="-1" {@attach header}>{@render identity()}</div>
  {/if}

  <AccountPickers bind:presence />

  {#if context}
    <div class="ca-account-menu__context">
      {#if done}
        <p class="ca-account-menu__done">
          <span>{done.message}</span>
          <Button variant="ghost" size="sm" class="ca-account-menu__undo" onclick={undo}>{t().accountMenu.undo}</Button>
        </p>
      {:else}
        {@render context({ done: finish })}
      {/if}
    </div>
  {/if}

  {#if items.length}
    <ul class="ca-account-menu__list" role="list">
      {#each items as item}
        <li>
          {#if item.href && !item.onclick}
            <a class="ca-account-menu__row" data-row="" href={linkUrl(item.href)} aria-keyshortcuts={item.shortcut} onclick={(e) => link(e, item)}>{@render row(item)}</a>
          {:else}
            <button type="button" class="ca-account-menu__row" data-row="" aria-keyshortcuts={item.shortcut} onclick={() => pick(item)}>{@render row(item)}</button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if children}
    <div class="ca-account-menu__extra" {@attach menuRows(t().accountMenu.title)}>{@render children()}</div>
  {/if}

  <AccountPickers {theme} {density} />

  {#if onSignOut}
    <div class="ca-account-menu__end">
      {#if asking}
        <div class="ca-account-menu__ask" role="group" aria-label={t().accountMenu.confirmTitle}>
          <span>{t().accountMenu.confirmTitle}</span>
          <Button variant="ghost" size="sm" class="ca-account-menu__cancel" onclick={stay}>{t().accountMenu.cancel}</Button>
          <Button size="sm" onclick={() => { close(); void onSignOut(); }}>{t().accountMenu.signOut}</Button>
        </div>
      {:else}
        <button type="button" class="ca-account-menu__row ca-account-menu__signout" data-row="" onclick={signOut}>
          <LogOut size={18} aria-hidden="true" />
          <span class="ca-account-menu__label">{t().accountMenu.signOut}</span>
        </button>
      {/if}
    </div>
  {/if}
</div>
