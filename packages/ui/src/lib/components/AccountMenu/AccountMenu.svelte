<script lang="ts" module>
  export type { AccountMenuItem } from './types.js';
</script>

<script lang="ts">
  import './account-menu.css';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { accountMenu } from '../../i18n/groups/accountMenu.js';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import Avatar from '../Avatar/Avatar.svelte';
  import Popover from '../Popover/Popover.svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import AccountPanel from './AccountPanel.svelte';
  import type { AccountPanelProps } from './types.js';
  const t = useMessages(accountMenu);

  interface Props extends AccountPanelProps {
    /**
     * `menu`: a panel under the avatar. `sheet`: a bottom sheet. `auto` (default): the sheet below 900px,
     * the panel from there up, like the shell's own switch.
     */
    layout?: 'auto' | 'menu' | 'sheet';
    /** Where the panel opens relative to the avatar. Default `bottom` / `end`. */
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    class?: string;
  }

  let { presence = $bindable(), layout = 'auto', side = 'bottom', align = 'end', class: className = '', ...rest }: Props = $props();

  let initials = $derived(
    rest.name.trim().split(/\s+/).filter(Boolean).map((w) => Array.from(w)[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join('').toUpperCase()
  );
  const label = $derived(
    [t().accountMenu.trigger(rest.name), presence && t().accountMenu[presence]].filter(Boolean).join(', ')
  );

  let open = $state(false);
  let confirmOpen = $state(false);
  let byKey = $state(false);
  const close = () => (open = false);
</script>

<!-- The initials are drawn by CSS, not text: text inside the button joins its visible label, which the name ("Account of Ana Lima") cannot contain (axe label-content-name-mismatch). -->
{#snippet initialsMark()}<span class="ca-account-menu__initials" data-initials={initials}></span>{/snippet}

{#snippet trigger(props: Record<string, unknown>)}
  <button
    type="button"
    class="ca-account-menu__trigger {className}"
    aria-label={label}
    {...props}
    onclick={(e) => {
      byKey = e.detail === 0;
      (props.onclick as (e: MouseEvent) => void)(e);
    }}
    onkeydown={(e) => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      byKey = true;
      if (!open) (props.onclick as (e: MouseEvent) => void)(new MouseEvent('click'));
    }}
  >
    <Avatar src={rest.src} alt={rest.name} decorative size="sm" fallback={initialsMark} />
  </button>
{/snippet}

{#snippet panel()}
  <AccountPanel {...rest} bind:presence {close} onconfirm={() => (confirmOpen = true)} focusHeader={byKey} />
{/snippet}

{#if layout === 'sheet'}
  {@render trigger({ 'aria-haspopup': 'dialog', 'aria-expanded': open, onclick: () => (open = true) })}
  <Sheet bind:open title={t().accountMenu.title}>{@render panel()}</Sheet>
{:else}
  <Popover bind:open {side} {align} mobile={layout === 'menu' ? 'popover' : 'sheet'} title={t().accountMenu.title} label={t().accountMenu.title} class="ca-account-menu__popover">
    {#snippet triggerChild(props)}{@render trigger(props)}{/snippet}
    {@render panel()}
  </Popover>
{/if}

{#if rest.onSignOut && rest.confirmSignOut === true}
  <AlertDialog
    bind:open={confirmOpen}
    title={t().accountMenu.confirmTitle}
    description={t().accountMenu.confirmDescription}
    confirmLabel={t().accountMenu.signOut}
    destructive
    onconfirm={() => rest.onSignOut?.()}
  />
{/if}
