<script lang="ts" module>
  import type { IconComponent } from '../../types.js';

  /** An entry of the account menu (settings, notifications, help). */
  export interface AccountMenuItem {
    label: string;
    icon?: IconComponent;
    /** Where the entry goes. Without `onclick`, a plain click calls `onNavigate(href)`, or the browser navigates when there is no `onNavigate`. */
    href?: string;
    /** Runs on pick, instead of navigating. */
    onclick?: () => void;
  }
</script>

<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import { Monitor, Moon, Sun } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { accountMenu } from '../../i18n/groups/accountMenu.js';
  import { colorScheme, type ColorScheme } from '../../stores/color-scheme.svelte.js';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import Avatar from '../Avatar/Avatar.svelte';
  import Button from '../Button/Button.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import DropdownMenuLabel from '../DropdownMenu/DropdownMenuLabel.svelte';
  import DropdownMenuRadioGroup from '../DropdownMenu/DropdownMenuRadioGroup.svelte';
  import DropdownMenuRadioItem from '../DropdownMenu/DropdownMenuRadioItem.svelte';
  import DropdownMenuSeparator from '../DropdownMenu/DropdownMenuSeparator.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import SegmentedControl from '../ToggleGroup/SegmentedControl.svelte';
  import { mediaBelow } from '../Layout/breakpoints.js';
  const t = useMessages(accountMenu);

  interface Props {
    /** The person: shown in the menu header and as the name of the avatar button. */
    name: string;
    email?: string;
    /** Avatar image; the initials of `name` show without it. */
    src?: string;
    items?: AccountMenuItem[];
    /** A Light / Dark / System picker bound to the theme store (`colorScheme`). Default true. */
    theme?: boolean;
    /** Adds a destructive "Sign out" entry that calls this. Without it there is none. */
    onSignOut?: () => void | Promise<void>;
    /** Asks before signing out: a dialog opens, and `onSignOut` runs only when it is confirmed. Default false. */
    confirmSignOut?: boolean;
    /** Routes `href` entries; without it the browser navigates. */
    onNavigate?: (href: string) => void;
    /**
     * `menu`: a dropdown under the avatar. `sheet`: a bottom sheet. `auto` (default): the sheet below 900px,
     * the dropdown from there up, like the shell's own switch.
     */
    layout?: 'auto' | 'menu' | 'sheet';
    /** Where the dropdown opens relative to the avatar. Default `bottom` / `end`. */
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    /** Extra rows of the menu or sheet, above the theme picker. */
    children?: Snippet;
    class?: string;
  }

  let {
    name,
    email,
    src,
    items = [],
    theme = true,
    onSignOut,
    confirmSignOut = false,
    onNavigate,
    layout = 'auto',
    side = 'bottom',
    align = 'end',
    children,
    class: className = '',
  }: Props = $props();

  let initials = $derived(
    name.trim().split(/\s+/).filter(Boolean).map((w) => Array.from(w)[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join('').toUpperCase()
  );

  let narrow = $state(false);
  onMount(() => {
    const mq = matchMedia(mediaBelow('md'));
    narrow = mq.matches;
    const on = () => (narrow = mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });
  let asSheet = $derived(layout === 'sheet' || (layout === 'auto' && narrow));

  let menuOpen = $state(false);
  let sheetOpen = $state(false);
  let confirmOpen = $state(false);

  const schemes = $derived([
    { value: 'light' as const, label: t().accountMenu.light, icon: Sun },
    { value: 'dark' as const, label: t().accountMenu.dark, icon: Moon },
    { value: 'system' as const, label: t().accountMenu.system, icon: Monitor },
  ]);
  function pick(item: AccountMenuItem) {
    if (item.onclick) item.onclick();
    else if (item.href) {
      const href = linkUrl(item.href, 'AccountMenu');
      if (href) (onNavigate ?? ((to: string) => location.assign(to)))(href);
    }
  }
  /** A plain click on a sheet link goes to the router; a modified one opens the browser's tab. */
  function link(e: MouseEvent, item: AccountMenuItem) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (item.onclick || onNavigate) e.preventDefault();
    sheetOpen = false;
    if (item.onclick || onNavigate) pick(item);
  }
  function signOut() {
    if (confirmSignOut) confirmOpen = true;
    else void onSignOut?.();
  }
</script>

{#snippet identity()}
  <div class="ca-account-menu__identity">
    <Avatar {src} alt={name} decorative size="md" />
    <div class="ca-account-menu__who">
      <span class="ca-account-menu__name">{name}</span>
      {#if email}<span class="ca-account-menu__email">{email}</span>{/if}
    </div>
  </div>
{/snippet}

<!-- The initials are drawn by CSS, not text: text inside the button joins its visible label, which the name ("Account menu, Ana Lima") cannot contain (axe label-content-name-mismatch). -->
{#snippet initialsMark()}<span class="ca-account-menu__initials" data-initials={initials}></span>{/snippet}

{#snippet trigger(props: Record<string, unknown>)}
  <button type="button" class="ca-account-menu__trigger {className}" aria-label={t().accountMenu.trigger(name)} {...props}>
    <Avatar {src} alt={name} decorative size="sm" fallback={initialsMark} />
  </button>
{/snippet}

{#if asSheet}
  {@render trigger({ 'aria-haspopup': 'dialog', onclick: () => (sheetOpen = true) })}
  <Sheet bind:open={sheetOpen} title={t().accountMenu.title}>
    <div class="ca-account-menu__sheet">
      {@render identity()}
      {#if items.length}
        <ul class="ca-account-menu__list" role="list">
          {#each items as item}
            <li>
              {#if item.href && !item.onclick}
                <a class="ca-account-menu__row" href={linkUrl(item.href, 'AccountMenu')} onclick={(e) => link(e, item)}>
                  {#if item.icon}<item.icon size={22} />{/if}
                  <span>{item.label}</span>
                </a>
              {:else}
                <button type="button" class="ca-account-menu__row" onclick={() => { sheetOpen = false; pick(item); }}>
                  {#if item.icon}<item.icon size={22} />{/if}
                  <span>{item.label}</span>
                </button>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
      {@render children?.()}
      {#if theme}
        <div class="ca-account-menu__theme">
          <span class="ca-account-menu__theme-title">{t().accountMenu.theme}</span>
          <SegmentedControl
            fullWidth
            items={schemes}
            value={colorScheme.preference}
            aria-label={t().accountMenu.theme}
            onchange={(v) => colorScheme.setPreference(v as ColorScheme)}
          />
        </div>
      {/if}
      {#if onSignOut}
        <Button variant="destructive" fullWidth onclick={() => { sheetOpen = false; signOut(); }}>{t().accountMenu.signOut}</Button>
      {/if}
    </div>
  </Sheet>
{:else}
  <DropdownMenu bind:open={menuOpen} {side} {align}>
    {#snippet triggerChild(props)}{@render trigger(props)}{/snippet}
    <div class="ca-account-menu__head">{@render identity()}</div>
    <DropdownMenuSeparator />
    {#each items as item}
      <DropdownMenuItem onclick={() => pick(item)}>
        {#snippet icon()}{#if item.icon}<item.icon size={16} />{/if}{/snippet}
        {item.label}
      </DropdownMenuItem>
    {/each}
    {@render children?.()}
    {#if theme}
      {#if items.length}<DropdownMenuSeparator />{/if}
      <DropdownMenuLabel>{t().accountMenu.theme}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        aria-label={t().accountMenu.theme}
        value={colorScheme.preference}
        onValueChange={(v) => colorScheme.setPreference(v as ColorScheme)}
      >
        {#each schemes as s}
          <DropdownMenuRadioItem value={s.value} closeOnSelect>{s.label}</DropdownMenuRadioItem>
        {/each}
      </DropdownMenuRadioGroup>
    {/if}
    {#if onSignOut}
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onclick={signOut}>{t().accountMenu.signOut}</DropdownMenuItem>
    {/if}
  </DropdownMenu>
{/if}

{#if onSignOut && confirmSignOut}
  <AlertDialog
    bind:open={confirmOpen}
    title={t().accountMenu.confirmTitle}
    description={t().accountMenu.confirmDescription}
    confirmLabel={t().accountMenu.signOut}
    destructive
    onconfirm={() => onSignOut()}
  />
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-account-menu__trigger {
      --ca-focus-offset: var(--ca-space-0-5);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: var(--ca-touch-target);
      min-height: var(--ca-touch-target);
      padding: 0;
      border: none;
      border-radius: var(--ca-radius-round);
      background: transparent;
      -webkit-tap-highlight-color: transparent;
    }

    .ca-account-menu__initials::after {
      content: attr(data-initials);
    }

    .ca-account-menu__identity {
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      min-width: 0;
    }
    .ca-account-menu__head {
      padding: var(--ca-space-2) var(--ca-space-3);
    }
    .ca-account-menu__who {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .ca-account-menu__name {
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-primary);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ca-account-menu__email {
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ca-account-menu__sheet {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-4);
    }
    .ca-account-menu__list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .ca-account-menu__row {
      --ca-focus-offset: calc(var(--ca-border-width-focus) * -1);
      box-sizing: border-box;
      width: 100%;
      min-height: calc(var(--ca-touch-target) + var(--ca-space-3));
      display: flex;
      align-items: center;
      gap: var(--ca-space-3);
      padding: 0 var(--ca-space-3);
      border: none;
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: var(--ca-text-primary);
      font: inherit;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-medium);
      text-align: start;
      text-decoration: none;
      -webkit-tap-highlight-color: transparent;
    }
    .ca-account-menu__theme {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
    }
    .ca-account-menu__theme-title {
      font-size: var(--ca-font-size-caption);
      font-weight: var(--ca-font-weight-semibold);
      color: var(--ca-text-hint);
      text-transform: uppercase;
      letter-spacing: var(--ca-overline-tracking);
    }
}
</style>
