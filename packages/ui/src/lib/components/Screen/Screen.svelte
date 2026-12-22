<script lang="ts" module>
  import type { IconComponent, IconSource } from '../../types.js';
  import type { CatTone } from '../../theme/cat-tones.js';

  export type { ScreenKind } from './recipes.js';

  /** One thing a person can do on a screen. */
  export interface ScreenAction {
    /** Stable id; the `decisions` name an action by it. */
    id: string;
    /** What the button says, a verb or a verb and its object ("Export", "Delete deal"). */
    label: string;
    /** Runs when the action is chosen (after the confirmation, when `confirm` is set). */
    run: () => void | Promise<void>;
    /** Drawn before the label. On a phone the icon alone shows, beside the title: without one the action waits in the menu. */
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
   * (below 900px the primary goes to the bar at the bottom, with the other answer of a `form`, `wizard` or `focus`, and
   * the rest to the shell's bar: `bar` as icon buttons, `overflow` in its menu). `placement: 'body'` is an `auth` screen, whose
   * actions sit under the form.
   */
  export interface ScreenDecision {
    action: string;
    placement: 'header' | 'bar' | 'overflow' | 'bottom' | 'body';
    reason: 'primary' | 'fits' | 'container-width' | 'destructive' | 'narrow-viewport';
  }
</script>

<script lang="ts" generics="T = unknown">
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { DEV } from 'esm-env';
  import { screen } from '../../i18n/groups/screen.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { devWarn } from '../../utils/dev-warn.js';
  import type { MovedItem } from '../../utils/overflow.js';
  import { looksLikeId } from '../../utils/raw-text.js';
  import type { Resource } from '../../resource/resource.svelte.js';
  import { phoneLayout, ShellBar } from '../AppShell/shell-bar.svelte.js';
  import AlertDialog from '../AlertDialog/AlertDialog.svelte';
  import Boundary, { type BoundaryShape } from '../Boundary/Boundary.svelte';
  import Button from '../Button/Button.svelte';
  import MasterDetail from '../MasterDetail/MasterDetail.svelte';
  import PageShell from '../PageShell/PageShell.svelte';
  import StatusChip from '../StatusChip/StatusChip.svelte';
  import Stepper, { type StepItem } from '../Stepper/Stepper.svelte';
  import StickyActions from '../StickyActions/StickyActions.svelte';
  import { paneCount, screenRecipes, type ScreenKind, type ScreenPane, type ScreenRecipe } from './recipes.js';
  import { decide, inBar, otherAnswer } from './place.js';
  import ScreenActions from './ScreenActions.svelte';
  import ScreenAuth from './ScreenAuth.svelte';
  import ScreenBar from './ScreenBar.svelte';
  const t = useMessages(screen);

  /**
   * Other attributes go to the root `<div>` of the page (`PageShell`; an `auth` screen has none). In development the
   * outermost element carries `data-ca-kind`, `data-ca-decisions` (the `decisions` as JSON), `data-ca-panes` (how
   * many panes the width shows) and `data-ca-scroll` (`page` or `panes`).
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children' | 'role' | 'aria-labelledby' | 'tabindex' | 'resource'> {
    /** What the screen is. It decides the page width, the panes, where navigation and scrolling live and the skeleton: see `screenRecipes`. */
    kind: ScreenKind;
    /** The thing on screen: `title` is the human title (the `<h1>`), `type` a word before it ("Deal"), `id` shown beside the title as metadata, never as the title. `icon` and `tone` draw its kind before the title (`PageShell`). */
    entity?: { title: string; id?: string; type?: string; icon?: IconSource; tone?: CatTone };
    /** The one prominent action. In the header; below 900px in the bar at the bottom (`StickyActions`). In `auth`, under the form. */
    primary?: ScreenAction;
    /** Other actions, in the header while the header's width holds them, the rest in the "More actions" menu (see `ondecisions`). */
    secondary?: ScreenAction[];
    /** Actions that cannot be undone: always in the menu, with a confirmation when `confirm` is set. Not in `auth`. */
    destructive?: ScreenAction[];
    /** Facts about the entity, as chips under the title. */
    status?: ScreenStatus[];
    /** Why no kind fits. Required with `kind="custom"` (a dev warning without it): the next person reads why this screen is hand-made. */
    reason?: string;
    /** Called with where each action went and why, when it first renders and whenever a move changes it. */
    ondecisions?: (decisions: ScreenDecision[]) => void;
    /**
     * What loads the screen: a `createResource`. The screen draws its states in the body (`Boundary`): the skeleton in
     * the final `shape`, `empty`, `error` and the content, which `children` (or `master`) gets the data of.
     */
    resource?: Resource<T>;
    /** The skeleton while the first load runs, as `Boundary shape` (`list:5`, `record:4`, `cards:3`). Default: the kind's own. */
    shape?: BoundaryShape;
    /** The resource is a collection and holds nothing: say what to do next (an `EmptyState`). Default: a plain one. */
    empty?: Snippet;
    /** The load failed. Gets the error and a retry. Default: `QueryError` with a retry button. */
    error?: Snippet<[unknown, () => void]>;
    /** The supporting pane (properties, summary, preview, help): beside the body from 840px, after it below. `auth`: the panel beside the form. `master-detail`: the third pane, beside the detail from 1600px. */
    aside?: Snippet;
    /** Accessible name of `aside`. @default 'Details' */
    asideLabel?: string;
    /** The third pane (activity, comments, history): beside the body from 1600px, under it from 840px, after it below. */
    feed?: Snippet;
    /** Accessible name of `feed`. @default 'Activity' */
    feedLabel?: string;
    /** `wizard`: the steps, as `Stepper` (a progress bar under 840px, a list beside the step from 840px). */
    steps?: StepItem[];
    /** `wizard`: the current step (0-based). Bindable. */
    step?: number;
    /** `master-detail`: the rows. Gets the data of `resource`. */
    master?: Snippet<[T]>;
    /** `master-detail`: the selected row's detail. */
    detail?: Snippet;
    /** `master-detail`: shown in the detail's place while no row is selected. */
    unselected?: Snippet;
    /** `master-detail`: the id of the selected row. Bindable. */
    selected?: string | null;
    /** `master-detail`: title of the detail (and of the pane that covers the list on a narrow screen). Default: the entity's title. */
    detailTitle?: string;
    /** `master-detail`: accessible name of the list (a landmark of its own; name it differently from the page title). */
    masterLabel?: string;
    /** `auth`: the brand beside the form: a `name`, the `mark` (two letters by default) and where it links. */
    brand?: { name: string; mark?: string; href?: string };
    /** A back link before the title (`focus`, `form`, `wizard`). */
    backHref?: string;
    /** Accessible name of the back link. */
    backLabel?: string;
    /** Runs when the back link is clicked. */
    onback?: (e: MouseEvent) => void;
    class?: string;
    /** The body: an `AppList`, `AppForm` or `AppSettings` with `embedded`, a `Kanban`, or any content. Gets the data of `resource`. */
    children?: Snippet<[T]>;
  }

  let {
    kind,
    entity,
    primary,
    secondary = [],
    destructive = [],
    status = [],
    reason,
    ondecisions,
    resource,
    shape,
    empty,
    error,
    aside,
    asideLabel,
    feed,
    feedLabel,
    steps,
    step = $bindable(0),
    master,
    detail,
    unselected,
    selected = $bindable(null),
    detailTitle = '',
    masterLabel,
    brand,
    backHref,
    backLabel,
    onback,
    class: className = '',
    children,
    ...rest
  }: Props = $props();

  const recipe = $derived<ScreenRecipe>(screenRecipes[kind] ?? screenRecipes.custom);
  const kinds = Object.keys(screenRecipes);
  // A screen without a `resource` has no data to give its body.
  const none = undefined as T;
  $effect(() => {
    if (!(kind in screenRecipes)) devWarn(`screen-kind:${kind}`, `<Screen kind="${kind}"> is not a kind (${kinds.join(', ')}). It is laid out as "custom".`);
    else if (kind === 'custom' && !reason?.trim()) devWarn(`screen-reason:${entity?.title ?? ''}`, `<Screen kind="custom"> has no reason. Pass reason: why none of the kinds (${kinds.filter((k) => k !== 'custom').join(', ')}) fits this screen.`);
  });
  $effect(() => {
    const title = entity?.title;
    if (title && looksLikeId(title)) devWarn(`screen-title:${title}`, `<Screen> title "${title}" looks like an id or a slug. Show the human name (the deal's name, the person's name) and pass the id as entity.id.`);
  });

  // The panes this kind lays out, in the order they are given room: the body, the steps, the supporting pane, the feed.
  const slots = $derived.by<ScreenPane[]>(() => {
    if (recipe.body === 'master-detail') return aside ? ['master', 'detail', 'aside'] : ['master', 'detail'];
    if (recipe.body === 'auth') return ['main', 'aside'];
    const out: ScreenPane[] = ['main'];
    for (const [pane, given] of [['steps', kind === 'wizard' && !!steps], ['aside', !!aside], ['feed', !!feed]] as const) if (given && out.length < recipe.panes) out.push(pane);
    return out;
  });
  $effect(() => {
    const most = recipe.panes;
    const misplaced: string[] = [];
    if (aside && !slots.includes('aside') && recipe.body !== 'auth') misplaced.push('aside');
    if (feed && !slots.includes('feed')) misplaced.push('feed');
    if (misplaced.length) devWarn(`screen-pane:${kind}:${misplaced.join()}`, `<Screen kind="${kind}"> lays out ${most} pane${most === 1 ? '' : 's'}: \`${misplaced.join('` and `')}\` is not shown. Move it into the body, or use a kind with more panes (see screenRecipes).`);
    if (kind === 'wizard' && !steps?.length) devWarn('screen-steps', '<Screen kind="wizard"> has no `steps`. Pass them: a wizard shows where the person is.');
    if (kind !== 'wizard' && steps) devWarn(`screen-steps:${kind}`, `<Screen kind="${kind}"> got \`steps\`: only the wizard recipe draws them.`);
    if (kind === 'master-detail' && !(master && detail)) devWarn('screen-master-detail', '<Screen kind="master-detail"> needs `master` (the rows) and `detail` (the selected row).');
    if (kind !== 'master-detail' && (master || detail)) devWarn(`screen-master:${kind}`, `<Screen kind="${kind}"> got \`master\` or \`detail\`: only the master-detail recipe draws them. Use \`children\`.`);
    if (kind === 'auth' && destructive.length) devWarn('screen-auth-destructive', '<Screen kind="auth"> got `destructive` actions: a screen before sign-in has none.');
  });

  // The room the screen is given, never the device: panes follow it.
  let frame = $state<HTMLElement | null>(null);
  let room = $state(0);
  $effect(() => {
    const el = frame;
    if (!el) return;
    room = el.getBoundingClientRect().width;
    const ro = new ResizeObserver((entries) => (room = entries[0]?.contentRect.width ?? room));
    ro.observe(el);
    return () => ro.disconnect();
  });
  const panes = $derived(Math.min(slots.length, paneCount(room, recipe.panes)));

  const phone = phoneLayout(); // StickyActions is a bar: below 900px, or the shell's `mobileBreakpoint`
  const bottom = $derived(phone() && !!primary && recipe.body !== 'auth');
  // On a phone the other answer of a form stays beside the primary; the rest goes to the shell's bar, if it has one.
  const answer = $derived(otherAnswer(kind, secondary));
  const beside = $derived(bottom ? answer : undefined);
  const others = $derived(secondary.filter((a) => a !== beside));
  const shellBar = new ShellBar(() => (recipe.body === 'auth' ? undefined : (frame ?? undefined)));
  const placed = $derived(shellBar.current ? inBar(others, destructive.length > 0) : undefined);
  const inHeader = $derived(!!primary && !bottom && recipe.body !== 'auth');
  const hasRow = $derived(recipe.body !== 'auth' && (inHeader || others.length > 0 || destructive.length > 0));
  const hasMore = $derived(recipe.body !== 'auth' && (others.length > 0 || destructive.length > 0));

  // The secondaries the header had no room for (ScreenActions measures its row).
  let moved = $state.raw<MovedItem[]>([]);

  const decisions = $derived(decide({ auth: recipe.body === 'auth', primary, secondary, destructive, bottom, beside, bar: placed, moved: new Set(moved.map((m) => m.el.dataset.caAction)) }));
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
      const found = [...root.querySelectorAll<HTMLElement>('[data-ca-primary], [data-priority="primary"], .ca-btn--filled')].filter((el) => !el.closest('dialog, [role="dialog"], [role="alertdialog"], [role="menu"], .ca-boundary[data-state="error"]') && el.checkVisibility());
      if (found.length > 1) devWarn(`screen-primaries:${found.map((el) => el.textContent?.trim()).join('|')}`, `<Screen> shows ${found.length} primary actions (${found.map((el) => `"${el.textContent?.trim()}"`).join(', ')}). One screen has one: pass it as primary and make the others secondary (variant outlined or ghost).`);
    };
    check();
    const mo = new MutationObserver(check);
    mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-priority', 'data-overflowed'] });
    return () => mo.disconnect();
  }
</script>

{#snippet button(a: ScreenAction, variant: 'filled' | 'outlined' | 'ghost', isPrimary: boolean, full: boolean)}
  {#snippet lead()}{#if a.icon}{@const Icon = a.icon}<Icon size={16} />{/if}{/snippet}
  <Button {variant} tone={variant === 'filled' ? 'brand' : 'neutral'} fullWidth={full} leading={a.icon ? lead : undefined} disabled={a.disabled} disabledReason={a.disabledReason} onclick={() => invoke(a)} data-ca-action={a.id} data-ca-primary={isPrimary ? '' : undefined} data-ca-answer={a === answer ? '' : undefined}>{a.label}</Button>
{/snippet}

{#snippet barActions()}{#if placed}<ScreenBar {placed} {destructive} {invoke} />{/if}{/snippet}

{#snippet bottomBar()}
  {#if bottom && primary}
    <StickyActions align="stretch" role="group" aria-label={t().screen.actions}>{#if beside}{@render button(beside, 'ghost', false, false)}{/if}{@render button(primary, 'filled', true, true)}</StickyActions>
  {/if}
{/snippet}

{#snippet headerActions()}
  <ScreenActions bind:moved secondary={others} {destructive} {invoke} {button} primary={inHeader ? primary : undefined} />
{/snippet}

{#snippet statusRow()}
  {#each status as s}<StatusChip status={s.tone} label={s.label} />{/each}
{/snippet}

{#snippet idMark()}<span class="ca-screen__id">{entity?.id}</span>{/snippet}

{#snippet ready(data: T)}{@render children?.(data)}{/snippet}
{#snippet masterReady(data: T)}{@render master?.(data)}{/snippet}

<!-- The body: the content, or the `Boundary` that draws every state of the resource around it. -->
{#snippet body()}
  {#if resource}
    <Boundary {resource} shape={shape ?? recipe.shape} {empty} {error} children={ready} />
  {:else}
    {@render children?.(none)}
  {/if}
{/snippet}

{#snippet masterPane()}
  {#if resource}
    <Boundary {resource} shape={shape ?? recipe.shape} {empty} {error} children={masterReady} />
  {:else}
    {@render master?.(none)}
  {/if}
{/snippet}

{#snippet stepsPane()}
  {#if steps}<Stepper {steps} bind:current={step} orientation={panes >= 2 ? 'vertical' : 'compact'} />{/if}
{/snippet}

<!-- The actions of an `auth` screen: under the form, full width, the same set at every width. -->
{#snippet authActions()}
  {#if primary}{@render button(primary, 'filled', true, true)}{/if}
  {#each secondary as a (a.id)}{@render button(a, 'outlined', false, true)}{/each}
{/snippet}

<!-- A column of panes: the CSS lays them out from the width of the frame (1, 2 or 3 columns) and in DOM order below 840px. -->
{#snippet columns()}
  <div class="ca-screen__panes" data-slots={slots.length} data-steps={slots.includes('steps') ? '' : undefined}>
    {#each slots as slot (slot)}
      {#if slot === 'steps'}
        <div class="ca-screen__pane" data-pane="steps" style:--ca-pane-order={recipe.mobile.indexOf('steps')}>{@render stepsPane()}</div>
      {:else if slot === 'aside'}
        <aside class="ca-screen__pane" data-pane="aside" aria-label={asideLabel ?? t().screen.aside} style:--ca-pane-order={recipe.mobile.indexOf('aside')}>{@render aside?.()}</aside>
      {:else if slot === 'feed'}
        <section class="ca-screen__pane" data-pane="feed" aria-label={feedLabel ?? t().screen.feed} style:--ca-pane-order={recipe.mobile.indexOf('feed')}>{@render feed?.()}</section>
      {:else}
        <div class="ca-screen__pane" data-pane="main" style:--ca-pane-order={recipe.mobile.indexOf('main')}>{@render body()}</div>
      {/if}
    {/each}
  </div>
{/snippet}

<!-- A list and its detail: MasterDetail answers its own width, which here is the frame's (the page padding is off), so it
     shows two columns from 840px and, with an aside, three from 1600px. -->
{#snippet noDetail()}{/snippet}
{#snippet masterDetail()}
  <MasterDetail
    bind:selected
    breakpoint="expanded"
    listWidth="22rem"
    asideWidth="20rem"
    detailMin="calc(1600px - 42rem)"
    detailTitle={detailTitle || entity?.title || ''}
    {masterLabel}
    asideTitle={asideLabel ?? t().screen.aside}
    master={masterPane}
    detail={detail ?? noDetail}
    empty={unselected}
    {aside}
  />
{/snippet}

<div bind:this={frame} class={['ca-screen-frame', { 'ca-screen-frame--panes': recipe.scroll === 'panes', 'ca-screen-frame--bleed': recipe.body === 'master-detail', 'ca-screen-frame--wide': slots.length === 3 && recipe.body === 'page' }]} style:--ca-boundary-card={kind === 'dashboard' ? '6rem' : undefined} data-ca-kind={DEV ? kind : undefined} data-ca-decisions={DEV ? JSON.stringify(decisions) : undefined} data-ca-panes={DEV ? panes : undefined} data-ca-scroll={DEV ? recipe.scroll : undefined} {@attach watchPrimaries}>
  {#if recipe.body === 'auth'}
    <ScreenAuth {entity} {brand} panel={aside} {body} actions={primary || secondary.length > 0 ? authActions : undefined} />
  {:else}
    <PageShell
      {...rest}
      class="ca-screen {className}"
      title={entity?.title} icon={entity?.icon} tone={entity?.tone}
      description={entity?.type}
      titleExtra={entity?.id ? idMark : undefined}
      layout={recipe.layout}
      maxWidth={recipe.maxWidth}
      scroll={recipe.scroll === 'page'}
      {backHref} {backLabel} {onback}
      status={status.length > 0 ? statusRow : undefined}
      actions={hasRow ? headerActions : undefined}
      barActions={hasMore ? barActions : undefined}
    >
      {#if recipe.body === 'page'}
        {@render columns()}
      {:else}
        <!-- The panes scroll inside the screen, so the page does not: the content fills what the header leaves. -->
        <div class="ca-screen__stack">
          <div class="ca-screen__fill">
            {#if recipe.body === 'master-detail'}{@render masterDetail()}{:else}{@render body()}{/if}
          </div>
          {@render bottomBar()}
        </div>
      {/if}
      {#if recipe.body === 'page'}{@render bottomBar()}{/if}
    </PageShell>
  {/if}
</div>

{#if confirming}
  <AlertDialog bind:open={confirmOpen} title={copy.title} description={copy.description} confirmLabel={copy.confirmLabel} destructive={destructive.includes(confirming)} onconfirm={() => confirming?.run()} />
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* The frame is the room the screen is given: the panes answer ITS width (a container query), not the viewport's.
       It stands where the page stood, so a flex parent (the shell's main) still gives the page the height that is left. */
    .ca-screen-frame {
      container-type: inline-size;
      container-name: ca-screen;
      flex: 1;
      min-height: 0;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    /* Panes (#1589). 1 column under 840px, in the order of `recipe.mobile`; 2 from 840px (a fixed 360px pane and a flexible
       one, Material 3 expanded); 3 from 1600px (extra-large). The widths repeat `TWO_PANES_FROM` and `THREE_PANES_FROM`. */
    .ca-screen__panes {
      display: grid;
      grid-template-columns: minmax(0, var(--ca-screen-main, 1fr));
      justify-content: start;
      align-items: start;
      gap: var(--ca-space-6);
    }
    .ca-screen__pane { min-width: 0; order: var(--ca-pane-order, 0); }
    /* In one column, what stands under a pane that is still loading waits for it: its content would push it down (#2419). */
    @container ca-screen (max-width: 839.98px) {
      .ca-screen__pane[data-pane='main']:has(> :global(.ca-boundary[data-state='loading'])) ~ .ca-screen__pane:not([data-pane='steps']) { visibility: hidden; }
    }
    /* Blocks of a pane stand apart (#2290). No specificity: any margin of the app wins. */
    :where(.ca-screen__pane, .ca-screen__pane > :global(.ca-boundary)) > :global(:where(* + *)) { margin-block-start: var(--ca-space-6); }
    /* A form's body is a reading column, as under the page's own layout. */
    :global(.ca-page-shell[data-layout='form']) .ca-screen__panes { --ca-screen-main: var(--ca-reading-width, 56rem); }
    /* PageShell caps its layout grid to the reading column; here the columns are the panes', so the cap moves to the body. */
    :global(.ca-screen .ca-page-shell__layout--reading) { grid-template-columns: minmax(0, 1fr); }

    @container ca-screen (min-width: 840px) {
      .ca-screen__panes:not([data-slots='1']) { grid-template-columns: minmax(0, var(--ca-screen-main, 1fr)) var(--ca-screen-side, 22.5rem); }
      .ca-screen__panes[data-steps] { grid-template-columns: var(--ca-screen-steps, 16rem) minmax(0, var(--ca-screen-main, 1fr)); }
      .ca-screen__pane { order: 0; }
      .ca-screen__panes[data-steps] > [data-pane='steps'] { grid-column: 1; grid-row: 1; }
      .ca-screen__panes[data-steps] > [data-pane='main'] { grid-column: 2; grid-row: 1; }
      .ca-screen__panes[data-slots='3'] > [data-pane='aside'] { grid-column: 2; grid-row: 1 / span 2; }
      .ca-screen__panes[data-slots='3'] > [data-pane='feed'] { grid-column: 1; grid-row: 2; }
    }
    @container ca-screen (min-width: 1600px) {
      .ca-screen__panes[data-slots='3'] { grid-template-columns: minmax(0, var(--ca-screen-main, 1fr)) var(--ca-screen-side, 22.5rem) var(--ca-screen-side, 22.5rem); }
      .ca-screen__panes[data-slots='3'] > [data-pane='aside'] { grid-column: 2; grid-row: 1; }
      .ca-screen__panes[data-slots='3'] > [data-pane='feed'] { grid-column: 3; grid-row: 1; }
      /* Three panes use the room: the page's width cap (90rem) would squeeze the first one. */
      .ca-screen-frame--wide > :global(.ca-page-shell) { --ps-max: var(--ca-page-max-wide, 120rem); }
    }

    /* The panes scroll, not the page: the frame is one screen tall, the page is a column that does not scroll, and the
       content takes what the header leaves. The page padding is off so MasterDetail and the board measure the frame. */
    .ca-screen-frame--panes {
      flex: 1 1 0;
      block-size: calc(var(--ca-vh-min) - var(--ca-shell-inset-top, 0px) - var(--ca-shell-inset-bottom, 0px));
    }
    .ca-screen-frame--panes > :global(.ca-page-shell) {
      flex: 1 1 0;
      min-block-size: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      padding-bottom: var(--ca-space-4);
    }
    /* A list and its detail run edge to edge under the header (as an inbox does); a board stays inside the page's padding. */
    .ca-screen-frame--bleed > :global(.ca-page-shell) { padding-inline: 0; padding-bottom: 0; }
    .ca-screen-frame--bleed :global(.ca-sticky-actions) { margin-inline: 0; }
    .ca-screen-frame--bleed :global(.ca-md__detail:not([data-state='modal'])) { box-shadow: inset var(--ca-border-width) 0 0 var(--ca-outline-subtle); }
    .ca-screen-frame--bleed :global(:is(.ca-page-shell__header, .ca-page-shell__filters)) { padding-inline: var(--ca-page-px); }
    .ca-screen-frame--panes :global(:is(.ca-page-shell__header, .ca-page-shell__filters)) { flex: none; }
    .ca-screen-frame--panes :global(.ca-page-shell__frame) { flex: 1 1 0; min-block-size: 0; display: flex; flex-direction: column; }
    .ca-screen-frame--panes :global(.ca-page-shell__layout) { flex: 1 1 0; min-block-size: 0; grid-template-rows: minmax(0, 1fr); }
    .ca-screen-frame--panes :global(.ca-page-shell__main) { min-block-size: 0; display: flex; flex-direction: column; align-self: stretch; } /* the grid's row: a 0px board, #1760 */
    .ca-screen__stack { flex: 1 1 0; min-block-size: 0; display: flex; flex-direction: column; }
    .ca-screen__fill { flex: 1 1 0; min-block-size: 0; }
    :is(.ca-screen__fill, .ca-screen__fill :global(.ca-md__master)) > :global(.ca-boundary) { block-size: 100%; }
    .ca-screen-frame--panes :global(:is(.ca-screen__fill, .ca-md__master) > .ca-boundary:is([data-state='empty'], [data-state='error'])) { display: grid; place-content: center; min-block-size: 100%; } /* said in the pane's middle, #1760 */
    @media (max-width: 599.98px) {
      .ca-screen-frame--bleed :global(:is(.ca-page-shell__header, .ca-page-shell__filters)) { padding-inline: var(--ca-page-px-sm); }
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
