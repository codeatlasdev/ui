<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { dialog } from '../../i18n/groups/dialog.js';
  import type { Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { X } from '@lucide/svelte';
  import '../layer-text.css';
  import './dialog.css';
  import './actions.css';
  import { devWarn } from '../../utils/dev-warn.js';
  import { createPresence } from '../../primitives/index.js';
  import { createIds } from '../../primitives/index.js';
  import { modalLayer } from './modal-layer.svelte.js';
  import { swipeSheet } from '../Sheet/drag-load.js';
  import { fitActions } from './fit-actions.js';
  import { cueFor, soundBus, type SoundProp } from '../../utils/sound-bus.js';
  const t = useMessages(dialog);

  /**
   * Dialog: second-layer modal.
   *
   * Architecture:
   *   overlay  → backdrop-filter blur(8px) + dark scrim over the page
   *   panel    → solid surface (--ca-surface-overlay) + strong shadow
   *
   * The panel does NOT use glass/blur: it sits on top of the already darkened overlay.
   * Blurring there would capture the scrim and look flat grey.
   *
   * Usage:
   *   <Dialog bind:open title="Confirm" description="This cannot be undone.">
   *     {#snippet actions()}
   *       <Button variant="outlined" onclick={() => open = false}>Cancel</Button>
   *       <Button variant="destructive" onclick={confirm}>Delete</Button>
   *     {/snippet}
   *   </Dialog>
   */

  /**
   * Other attributes (`data-testid`, `id`, `aria-*`) go to the `<dialog>`, like `Drawer`. An `aria-labelledby`
   * or `aria-label` replaces the title reference; `aria-describedby` is added to the description's.
   */
  interface Props
    extends Omit<HTMLDialogAttributes, 'children' | 'open' | 'title' | 'class' | 'role' | 'onclose' | 'oncancel'> {
    open?:         boolean;
    title?:        string;
    description?:  string;
    /** 'sm' = 400px | 'md' = 480px (default) | 'lg' = 600px | 'xl' = 820px | 'split' = 1100×720 two-column | 'full' = the whole viewport (an editor) */
    size?:         'sm' | 'md' | 'lg' | 'xl' | 'split' | 'full';
    /** Omits header, description and actions; body has no padding. Pass `title` for the accessible name (visually hidden). */
    chromeless?:   boolean;
    /**
     * Column template of the `size="split"` body (CSS `grid-template-columns`), e.g. `'2fr 3fr'`.
     * Default `'1fr 1fr'`. Sets `--ca-dialog-split-columns`.
     */
    splitColumns?: string;
    /**
     * Panel box of `size="split"`, any CSS length: `{ width: 'min(66vw, 80rem)', height: 'min(88svh, 56rem)' }`.
     * Default 1100×720, capped to the viewport. Sets `--ca-dialog-split-width` / `--ca-dialog-split-height`.
     */
    splitSize?:    { width?: string; height?: string };
    /**
     * Full screen below this breakpoint (`'sm'` = 600px, `'md'` = 900px), any `size`: exactly the
     * viewport (`--ca-vh`), square corners, safe-area padding kept. Focus trap and Escape are unchanged.
     */
    fullscreenBelow?: 'sm' | 'md';
    /**
     * `'sheet'`: below 900px the dialog is drawn as a bottom sheet (full width, `actions` at the end); wider, as
     * usual. CSS only, so a rotation never remounts the form. `size` and `placement` do not apply to the sheet;
     * `fullscreenBelow` wins under its breakpoint. @default 'dialog'
     */
    mobile?: 'dialog' | 'sheet';
    /** `mobile="sheet"` only: a downward drag on the sheet (from anywhere nothing can scroll up) closes it, as on `Sheet`. @default false */
    swipeToDismiss?: boolean;
    /** `'top'` anchors the panel `--ca-dialog-top-offset` (default `--ca-space-24`) below the top edge, for a palette or quick switcher whose results change height. @default 'center' */
    placement?: 'center' | 'top';
    /**
     * Render inside its container instead of the top layer: `position: absolute` over the nearest
     * positioned ancestor, no scrim over the page, no scroll lock, no focus trap, and Escape closes it
     * only from inside. It takes the tokens of its container, so it follows a `data-preset` or
     * `data-theme-scope` island (a preview frame, an embedded editor). Default false.
     */
    inline?:       boolean;
    /** Give the layer a browser-history entry under the overlay-history bridge, so Back closes it. Default true. */
    history?:      boolean;
    class?:        string;
    children?:     Snippet;
    /** The footer buttons. */ actions?:      Snippet;
    onOpenChange?: (open: boolean) => void;
    /** Plays `open` and `close` as the dialog opens and closes (a cue name replaces both) when `@codeatlasdev/ui/sound` is on. */
    sound?:        SoundProp;
  }

  let {
    open        = $bindable(false),
    title,
    description,
    size        = 'md',
    chromeless  = false,
    splitColumns,
    splitSize,
    fullscreenBelow,
    mobile,
    swipeToDismiss = false,
    placement = 'center',
    inline      = false,
    history     = true,
    class: className = '',
    children,
    actions,
    onOpenChange,
    sound,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    ...rest
  }: Props = $props();

  // `open` is bindable and can flip from outside: follow the value, not the handlers. The first run is
  // the initial state, not a transition.
  let seen = open;
  $effect(() => {
    const now = open;
    if (now === seen) return;
    seen = now;
    const cue = cueFor(sound, now ? 'open' : 'close');
    if (cue) soundBus.emit(cue);
  });

  // The panel is labelled by its title; without `title` (or an aria-label/aria-labelledby) it has no accessible name.
  $effect(() => {
    if (open && !title?.trim() && !rest['aria-label'] && !ariaLabelledby)
      devWarn('dialog-title', '<Dialog> has no `title`, so the dialog has no accessible name. Pass title (use chromeless to hide the header and keep the label).');
  });

  const maxW = { sm: '400px', md: '480px', lg: '600px', xl: '820px', split: 'none', full: 'none' } as const;

  const uid = $props.id();
  const ids = createIds(uid);
  const presence = createPresence(() => open);

  const close = () => change(false);
  function change(next: boolean) {
    if (next === open) return;
    open = next;
    onOpenChange?.(next);
  }
</script>

{#if presence.present}
  <!-- An explicit role keeps `[role="dialog"]` selectors (and every engine) seeing the dialog. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <dialog
    {...rest}
    class="ca-overlay ca-dialog ca-dialog--{size} {chromeless ? 'ca-dialog--chromeless' : ''} {inline ? 'ca-overlay--inline' : ''} {className}"
    role="dialog"
    tabindex="-1"
    data-ca-blur="sheet"
    aria-labelledby={ariaLabelledby ?? (rest['aria-label'] || !title ? undefined : ids.part('title'))}
    aria-describedby={[description ? ids.part('description') : '', ariaDescribedby ?? ''].filter(Boolean).join(' ') || undefined}
    data-state={open ? 'open' : 'closed'}
    data-fullscreen-below={fullscreenBelow}
    data-mobile={mobile}
    data-placement={placement === 'top' ? 'top' : undefined}
    data-inline={inline ? '' : undefined}
    style:--dialog-max-w={maxW[size]}
    style:--ca-dialog-split-columns={splitColumns}
    style:--ca-dialog-split-width={splitSize?.width}
    style:--ca-dialog-split-height={splitSize?.height}
    {@attach presence.ref}
    {@attach modalLayer(() => ({ onDismiss: close, initial: 'container', closing: !open, inline, history}))}
    {@attach swipeSheet(() => mobile === 'sheet' && swipeToDismiss, close)}
  >
    {#if !chromeless}
      <div class="ca-dialog__header">
        {#if title}
          <h2 id={ids.part('title')} class="ca-dialog__title">{title}</h2>
        {/if}
        <button type="button" class="ca-layer-close" aria-label={t().dialog.close} onclick={close}>
          <X size={16} stroke-width={2} />
        </button>
      </div>
    {:else if title}
      <h2 id={ids.part('title')} class="ca-sr-only">{title}</h2>
    {/if}

    {#if description}
      <p id={ids.part('description')} class={chromeless ? 'ca-sr-only' : 'ca-dialog__description'}>{description}</p>
    {/if}

    {#if children || chromeless}
      <div class="ca-dialog__body">{@render children?.()}</div>
    {/if}

    {#if actions && !chromeless}
      <div class="ca-dialog__actions" data-ca-actions {@attach fitActions}>{@render actions()}</div>
    {/if}
  </dialog>
{/if}
