<script lang="ts">
  import { untrack } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { dialog } from '../../i18n/groups/dialog.js';
  import type { Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { X } from '@lucide/svelte';
  import Sheet from '../Sheet/Sheet.svelte';
  import { mediaBelow } from '../Layout/breakpoints.js';
  import './dialog.css';
  import './actions.css';
  import { devWarn } from '../../utils/dev-warn.js';
  import { createPresence } from '../../primitives/index.js';
  import { createIds } from '../../primitives/index.js';
  import { modalLayer } from './modal-layer.svelte.js';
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
    /** 'sm' = 400px | 'md' = 480px (default) | 'lg' = 600px | 'xl' = 820px | 'split' = 1100×720 two-column */
    size?:         'sm' | 'md' | 'lg' | 'xl' | 'split';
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
     * `'sheet'`: below 900px it is a bottom `Sheet` (drag to close, keyboard aware), with `actions` as its footer;
     * wider, a dialog. Decided when it opens, so a rotation never remounts the form. `size`, `placement`,
     * `chromeless` and `split*` do not apply to the sheet. @default 'dialog'
     */
    mobile?: 'dialog' | 'sheet';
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
    actions?:      Snippet;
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
    mobile = 'dialog',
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

  const maxW = { sm: '400px', md: '480px', lg: '600px', xl: '820px', split: 'none' } as const;

  const uid = $props.id();
  const ids = createIds(uid);
  const presence = createPresence(() => open);

  // Read when it opens, never while open (switching would remount the form), and kept through the exit animation.
  let asSheet = $state(false);
  $effect.pre(() => {
    if (open) asSheet = untrack(() => mobile === 'sheet' && matchMedia(mediaBelow('md')).matches);
  });

  function change(next: boolean) {
    if (next === open) return;
    open = next;
    onOpenChange?.(next);
  }
</script>

{#if asSheet}
  <Sheet {...rest} bind:open={() => open, change} {title} {description} {history} {inline} class={className} footer={actions}>
    {@render children?.()}
  </Sheet>
{:else if presence.present}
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
    data-placement={placement === 'top' ? 'top' : undefined}
    data-inline={inline ? '' : undefined}
    style:--dialog-max-w={maxW[size]}
    style:--ca-dialog-split-columns={splitColumns}
    style:--ca-dialog-split-width={splitSize?.width}
    style:--ca-dialog-split-height={splitSize?.height}
    {@attach presence.ref}
    {@attach modalLayer(() => ({ onDismiss: () => change(false), initial: 'container', closing: !open, inline, history }))}
  >
    {#if chromeless}
      {#if title}
        <h2 id={ids.part('title')} class="ca-sr-only">{title}</h2>
      {/if}
      {#if description}
        <p id={ids.part('description')} class="ca-sr-only">{description}</p>
      {/if}
      <div class="ca-dialog__body">{@render children?.()}</div>
    {:else}
      <div class="ca-dialog__header">
        {#if title}
          <h2 id={ids.part('title')} class="ca-dialog__title">{title}</h2>
        {/if}
        <button type="button" class="ca-layer-close" aria-label={t().dialog.close} onclick={() => change(false)}>
          <X size={16} stroke-width={2} />
        </button>
      </div>

      {#if description}
        <p id={ids.part('description')} class="ca-dialog__description">{description}</p>
      {/if}

      {#if children}
        <div class="ca-dialog__body">{@render children()}</div>
      {/if}

      {#if actions}
        <div class="ca-dialog__actions" data-ca-actions {@attach fitActions}>{@render actions()}</div>
      {/if}
    {/if}
  </dialog>
{/if}
