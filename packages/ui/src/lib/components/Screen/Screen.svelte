<script lang="ts" module>
  import type { IconComponent } from '../../types.js';

  /**
   * What each kind of screen decides. The kind is a key of this map, so a recipe (#1589) is one more
   * entry: today only the page width, which is `PageShell`'s `layout`. `custom` takes the default.
   */
  const KINDS = {
    list: { layout: 'table' },
    form: { layout: 'form' },
    settings: { layout: 'settings' },
    record: { layout: 'record' },
    dashboard: { layout: 'dashboard' },
    custom: { layout: undefined },
  } as const satisfies Record<string, { layout: 'record' | 'dashboard' | 'settings' | 'form' | 'table' | 'fluid' | undefined }>;

  /** The kind of screen: `list`, `form`, `settings`, `record`, `dashboard` or `custom` (then `reason` says why no other fits). */
  export type ScreenKind = keyof typeof KINDS;

  /** One thing a person can do on a screen. */
  export interface ScreenAction {
    /** Stable id; the `decisions` name an action by it. */
    id: string;
    /** What the button says, a verb or a verb and its object ("Export", "Delete deal"). */
    label: string;
    /** Runs when the action is chosen (after the confirmation, when `confirm` is set). */
    run: () => void | Promise<void>;
    icon?: IconComponent;
    disabled?: boolean;
    /** Why `disabled`: said on tap and read as the description, so the action stays reachable. */
    disabledReason?: string;
    /**
     * Asks before running, in an `AlertDialog`: the question (`'Delete this deal?'`) or the whole copy.
     * The confirm button says `confirmLabel` (default: the action's `label`).
     */
    confirm?: string | { title: string; description?: string; confirmLabel?: string };
  }

  /** A fact about the thing on screen (plan, health, overdue). Drawn as a chip, never as a button. */
  export interface ScreenStatus {
    tone: 'success' | 'warning' | 'error' | 'info' | 'neutral';
    label: string;
  }

  /**
   * Where an action went and why. `reason`: `primary` (the one prominent action, in the header),
   * `fits` (a secondary the header had room for), `container-width` (a secondary the header's width
   * could not hold: it moved into the menu), `destructive` (always in the menu) and `narrow-viewport`
   * (below 900px the primary goes to the bar at the bottom).
   */
  export interface ScreenDecision {
    action: string;
    placement: 'header' | 'overflow' | 'bottom';
    reason: 'primary' | 'fits' | 'container-width' | 'destructive' | 'narrow-viewport';
  }
</script>

<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { DEV } from 'esm-env';
  import { Ellipsis } from '@lucide/svelte';
  import { screen } from '../../i18n/groups/screen.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { responsive } from '../../stores/responsive.svelte.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import { layoutOverflow, observeOverflow, overflowItems, type MovedItem } from '../../utils/overflow.js';
  import { looksLikeId } from '../../utils/raw-text.js';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import Button from '../Button/Button.svelte';
  import IconButton from '../Button/IconButton.svelte';
  import DropdownMenu from '../DropdownMenu/DropdownMenu.svelte';
  import DropdownMenuItem from '../DropdownMenu/DropdownMenuItem.svelte';
  import DropdownMenuSeparator from '../DropdownMenu/DropdownMenuSeparator.svelte';
  import PageShell from '../PageShell/PageShell.svelte';
  import StatusChip from '../StatusChip/StatusChip.svelte';
  import StickyActions from '../StickyActions/StickyActions.svelte';
  const t = useMessages(screen);

  /**
   * Other attributes go to the root `<div>` of the page. In development the root carries `data-ca-kind`
   * and `data-ca-decisions` (the `decisions` as JSON).
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children' | 'role' | 'aria-labelledby' | 'tabindex'> {
    /** What the screen is. It sets the page width (a list is wide, a form is a reading column) and, with #1589, the rest of the recipe. */
    kind: ScreenKind;
    /** The thing on screen: `title` is the human title (the `<h1>`), `type` a word before it ("Deal"), `id` shown beside the title as metadata, never as the title. */
    entity?: { title: string; id?: string; type?: string };
    /** The one prominent action. In the header; below 900px in the bar at the bottom (`StickyActions`). */
    primary?: ScreenAction;
    /** Other actions, in the header while the header's width holds them, the rest in the "More actions" menu (see `ondecisions`). */
    secondary?: ScreenAction[];
    /** Actions that cannot be undone: always in the menu, with a confirmation when `confirm` is set. */
    destructive?: ScreenAction[];
    /** Facts about the entity, as chips under the title. */
    status?: ScreenStatus[];
    /** Why no kind fits. Required with `kind="custom"` (a dev warning without it): the next person reads why this screen is hand-made. */
    reason?: string;
    /** Called with where each action went and why, when it first renders and whenever a move changes it. */
    ondecisions?: (decisions: ScreenDecision[]) => void;
    class?: string;
    /** The body: an `AppList`, `AppForm` or `AppSettings` with `embedded`, or any content. */
    children?: Snippet;
  }

  let { kind, entity, primary, secondary = [], destructive = [], status = [], reason, ondecisions, class: className = '', children, ...rest }: Props = $props();

  const recipe = $derived(KINDS[kind] ?? KINDS.custom);
  $effect(() => {
    if (!(kind in KINDS)) devWarn(`screen-kind:${kind}`, `<Screen kind="${kind}"> is not a kind (${Object.keys(KINDS).join(', ')}). It is laid out as "custom".`);
    else if (kind === 'custom' && !reason?.trim()) devWarn(`screen-reason:${entity?.title ?? ''}`, `<Screen kind="custom"> has no reason. Pass reason: why none of the kinds (${Object.keys(KINDS).filter((k) => k !== 'custom').join(', ')}) fits this screen.`);
  });
  $effect(() => {
    const title = entity?.title;
    if (title && looksLikeId(title)) devWarn(`screen-title:${title}`, `<Screen> title "${title}" looks like an id or a slug. Show the human name (the deal's name, the person's name) and pass the id as entity.id.`);
  });

  $effect(() => responsive.init());
  // Below the `md` breakpoint (900px, where StickyActions turns into a bar) the primary leaves the header.
  const bottom = $derived(responsive.isMobile && !!primary);
  const inHeader = $derived(!!primary && !bottom);
  const hasRow = $derived(inHeader || secondary.length > 0 || destructive.length > 0);

  // The row holds the secondaries and the primary; what does not fit goes to the menu (the same mechanics as
  // Toolbar overflow="menu" and the PageShell actions). The menu is always there while there is a destructive action.
  let row = $state<HTMLElement | null>(null);
  let moved = $state.raw<MovedItem[]>([]);
  const menuAlways = $derived(destructive.length > 0);

  $effect(() => {
    const bar = row;
    if (!bar) {
      moved = [];
      return;
    }
    const always = menuAlways;
    const layout = () => {
      const next = layoutOverflow(bar, {
        trigger: bar.querySelector<HTMLElement>(':scope > .ca-screen__more'),
        pinned: (el) => el.hasAttribute('data-ca-primary'),
        reserveAlways: always,
        previous: untrack(() => moved),
      });
      if (next) moved = next;
    };
    layout();
    // The row is as wide as its items, so it does not resize when the header gains room: watch the header too.
    const stopRow = observeOverflow(bar, () => overflowItems(bar), layout);
    const header = bar.closest('.ca-page-shell__header');
    const ro = new ResizeObserver(layout);
    if (header) ro.observe(header);
    return () => {
      stopRow();
      ro.disconnect();
    };
  });

  const decisions = $derived.by<ScreenDecision[]>(() => {
    const out: ScreenDecision[] = [];
    if (primary) out.push(bottom ? { action: primary.id, placement: 'bottom', reason: 'narrow-viewport' } : { action: primary.id, placement: 'header', reason: 'primary' });
    const gone = new Set(moved.map((m) => m.el.dataset.caAction));
    for (const a of secondary) out.push(gone.has(a.id) ? { action: a.id, placement: 'overflow', reason: 'container-width' } : { action: a.id, placement: 'header', reason: 'fits' });
    for (const a of destructive) out.push({ action: a.id, placement: 'overflow', reason: 'destructive' });
    return out;
  });
  let told = '';
  $effect(() => {
    const now = decisions;
    const sig = JSON.stringify(now);
    if (sig === told) return;
    told = sig;
    untrack(() => ondecisions?.(now));
  });

  // The confirmation of an action that asks first.
  let confirming = $state.raw<ScreenAction | null>(null);
  let confirmOpen = $state(false);
  function invoke(a: ScreenAction) {
    if (a.confirm) {
      confirming = a;
      confirmOpen = true;
    } else void a.run();
  }
  const copy = $derived.by(() => {
    const a = confirming;
    if (!a?.confirm) return { title: '', description: undefined, confirmLabel: '' };
    return typeof a.confirm === 'string' ? { title: a.confirm, description: undefined, confirmLabel: a.label } : { title: a.confirm.title, description: a.confirm.description, confirmLabel: a.confirm.confirmLabel ?? a.label };
  });

  // Dev: two prominent actions on one screen. The screen's own primary is one; a filled button in the body is another.
  function watchPrimaries(root: HTMLElement) {
    if (!DEV) return;
    const check = () => {
      const found = [...root.querySelectorAll<HTMLElement>('[data-ca-primary], [data-priority="primary"], .ca-btn--filled')].filter((el) => !el.closest('dialog, [role="dialog"], [role="alertdialog"], [role="menu"]') && el.checkVisibility());
      if (found.length > 1) devWarn(`screen-primaries:${found.map((el) => el.textContent?.trim()).join('|')}`, `<Screen> shows ${found.length} primary actions (${found.map((el) => `"${el.textContent?.trim()}"`).join(', ')}). One screen has one: pass it as primary and make the others secondary (variant outlined or ghost).`);
    };
    check();
    const mo = new MutationObserver(check);
    mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-priority', 'data-overflowed'] });
    return () => mo.disconnect();
  }
</script>

{#snippet button(a: ScreenAction, variant: 'filled' | 'outlined', isPrimary: boolean, full: boolean)}
  {#snippet lead()}{#if a.icon}{@const Icon = a.icon}<Icon size={16} />{/if}{/snippet}
  <Button {variant} tone={variant === 'outlined' ? 'neutral' : 'brand'} fullWidth={full} leading={a.icon ? lead : undefined} disabled={a.disabled} disabledReason={a.disabledReason} onclick={() => invoke(a)} data-ca-action={a.id} data-ca-primary={isPrimary ? '' : undefined}>{a.label}</Button>
{/snippet}

{#snippet entry(a: ScreenAction)}
  {#snippet icon()}{#if a.icon}{@const Icon = a.icon}<Icon size={16} />{/if}{/snippet}
  <DropdownMenuItem variant="destructive" icon={a.icon ? icon : undefined} disabled={a.disabled} onclick={() => invoke(a)}>{a.label}</DropdownMenuItem>
{/snippet}

{#snippet headerActions()}
  <div bind:this={row} class="ca-screen__actions">
    {#each secondary as a (a.id)}{@render button(a, 'outlined', false, false)}{/each}
    <span class="ca-screen__more" data-always={menuAlways ? '' : undefined}>
      <DropdownMenu align="end">
        {#snippet triggerChild(props)}
          <IconButton {...props} variant="ghost" size="md" aria-label={t().screen.more}><Ellipsis size={16} /></IconButton>
        {/snippet}
        {#each moved as item (item.el)}
          <DropdownMenuItem disabled={item.disabled} onclick={item.activate}>{item.label}</DropdownMenuItem>
        {/each}
        {#if moved.length > 0 && destructive.length > 0}<DropdownMenuSeparator />{/if}
        {#each destructive as a (a.id)}{@render entry(a)}{/each}
      </DropdownMenu>
    </span>
    {#if primary && inHeader}{@render button(primary, 'filled', true, false)}{/if}
  </div>
{/snippet}

{#snippet statusRow()}
  {#each status as s (s.label)}<StatusChip status={s.tone} label={s.label} />{/each}
{/snippet}

{#snippet idMark()}<span class="ca-screen__id">{entity?.id}</span>{/snippet}

<PageShell
  {...rest}
  class="ca-screen {className}"
  title={entity?.title}
  description={entity?.type}
  titleExtra={entity?.id ? idMark : undefined}
  layout={recipe.layout}
  status={status.length > 0 ? statusRow : undefined}
  actions={hasRow ? headerActions : undefined}
  data-ca-kind={DEV ? kind : undefined}
  data-ca-decisions={DEV ? JSON.stringify(decisions) : undefined}
  {@attach watchPrimaries}
>
  {@render children?.()}
  {#if bottom && primary}
    <StickyActions align="stretch" role="group" aria-label={t().screen.actions}>{@render button(primary, 'filled', true, true)}</StickyActions>
  {/if}
</PageShell>

{#if confirming}
  <AlertDialog bind:open={confirmOpen} title={copy.title} description={copy.description} confirmLabel={copy.confirmLabel} destructive={destructive.includes(confirming)} onconfirm={() => confirming?.run()} />
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The header's actions: one line. Each item keeps its size; what does not fit is hidden here (`data-overflowed`)
       and listed in the More menu. The row shrinks to the header (min-width: 0), which is what decides what fits. */
    .ca-screen__actions {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: flex-end;
      gap: var(--ca-space-2);
      flex: 0 1 auto;
      min-width: 0;
    }
    .ca-screen__actions > :global(*) {
      flex: none;
    }
    .ca-screen__actions > :global([data-overflowed]) {
      display: none;
    }
    .ca-screen__more {
      display: none;
    }
    .ca-screen__more:global([data-shown]),
    .ca-screen__more:global([data-measuring]),
    .ca-screen__more:global([data-always]) {
      display: inline-flex;
    }

    /* The id is metadata beside the title: secondary, monospaced, never the title itself. */
    .ca-screen__id {
      color: var(--ca-text-secondary);
      font-family: var(--ca-font-mono);
      font-size: var(--ca-font-size-caption);
      overflow-wrap: anywhere;
    }
}
</style>
