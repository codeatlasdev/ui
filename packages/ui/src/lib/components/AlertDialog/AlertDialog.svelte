<script lang="ts">
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { alertDialog } from '../../i18n/groups/alertDialog.js';
  import type { Snippet } from 'svelte';
  import { createIds, createPresence } from '../../primitives/index.js';
  import { modalLayer } from '../Dialog/modal-layer.svelte.js';
  import { fitActions } from '../Dialog/fit-actions.js';
  import Button from '../Button/Button.svelte';
  import TextField from '../TextField/TextField.svelte';
  import { createTriggerProps } from '../Popover/trigger.js';
  import '../Dialog/dialog.css';
  import '../Dialog/actions.css';
  const t = useMessages(alertDialog);

  /**
   * AlertDialog: confirmation that requires an explicit answer (role="alertdialog").
   *
   * Unlike Dialog: no "X" button, clicking outside does not close it, and initial focus lands on
   * the content. Escape and Cancel close it (and fire `oncancel`), except while `pending`.
   *
   * `onconfirm` may be async: while the promise is pending the confirm button shows a spinner,
   * Cancel is disabled and the dialog stays open. If it resolves, the dialog closes; if it
   * throws, it stays open (the error is rethrown).
   * Pass `pending` to control the state externally.
   *
   * `children` renders a body under the description (a confirmation field, a choice) and
   * `confirmDisabled` keeps Confirm off until it is valid (type-to-confirm). `confirmProps` and
   * `cancelProps` forward attributes (`data-testid`, `id`, `aria-*`) to the two buttons and
   * `cancelVariant` restyles Cancel.
   *
   * Usage:
   *   <AlertDialog
   *     bind:open
   *     title="Delete item?"
   *     description="This action cannot be undone."
   *     confirmLabel="Delete"
   *     destructive
   *     onconfirm={() => api.remove(id)}
   *   />
   */

  /** Attributes a caller may add to a dialog button; variant, loading state, label and click stay owned by the dialog. */
  interface ButtonExtras {
    id?: string;
    class?: string;
    size?: 'sm' | 'md' | 'lg';
    'aria-label'?: string;
    'aria-describedby'?: string;
    [data: `data-${string}`]: string | number | boolean | undefined;
  }

  /** Other attributes go to the root `<dialog>`. */
  interface Props extends Omit<HTMLDialogAttributes, 'open' | 'title' | 'children' | 'oncancel' | 'class' | 'role' | 'tabindex' | 'aria-labelledby' | 'aria-busy'> {
    open?:         boolean;
    title:         string;
    /** Plain text, or a snippet for rich text (links, emphasis). */
    description?:  string | Snippet;
    confirmLabel?: string;
    cancelLabel?:  string;
    /** Cancel button variant. Default `ghost`. */
    cancelVariant?: 'ghost' | 'outlined' | 'glass' | 'filled';
    /** Keeps Confirm disabled (type-to-confirm). Escape and Cancel still work. */
    confirmDisabled?: boolean;
    /** Adds a field under the description; Confirm stays off until exactly this text is typed. Empty again on close. */
    typeToConfirm?: string;
    /**
     * The control that opens the dialog; spread the props on it: `{#snippet trigger(props)}<Button {...props}>Delete</Button>{/snippet}`.
     * Its click does not reach a clickable row or card around it. Then no `bind:open` is needed.
     */
    trigger?: Snippet<[Record<string, unknown>]>;
    /** Attributes for the confirm button (`data-testid`, `id`, `aria-*`). */
    confirmProps?: ButtonExtras;
    /** Attributes for the cancel button. */
    cancelProps?:  ButtonExtras;
    /** Body between the description and the buttons: a confirmation field or a choice. */
    children?:     Snippet;
    /** Confirm button uses the destructive variant. */
    destructive?:  boolean;
    /** Controlled pending state. When omitted, pending is tracked while `onconfirm` is awaited. */
    pending?:      boolean;
    /** Runs on confirm. Dialog closes when it resolves (sync or async), unless it resolves `false`: the dialog stays open (a refused request that shows its own error in the body). */
    onconfirm:     () => void | boolean | Promise<void | boolean>;
    oncancel?:     () => void;
    /** Give the layer a browser-history entry under the overlay-history bridge, so Back closes it. Default true. */
    history?:      boolean;
    class?:        string;
  }

  let {
    open         = $bindable(false),
    title,
    description,
    confirmLabel,
    cancelLabel,
    cancelVariant = 'ghost',
    confirmDisabled = false,
    typeToConfirm,
    trigger,
    confirmProps,
    cancelProps,
    children,
    destructive  = false,
    pending      = false,
    onconfirm,
    oncancel,
    history      = true,
    class: className = '',
    ...rest
  }: Props = $props();

  let internalPending = $state(false);
  const isPending = $derived(pending || internalPending);

  async function confirm() {
    if (isPending) return;
    internalPending = true;
    try {
      if ((await onconfirm()) !== false) open = false;
    } finally {
      internalPending = false;
    }
  }

  function cancel() {
    if (isPending) return;
    open = false;
    oncancel?.();
  }

  const uid = $props.id();
  const ids = createIds(uid);

  let typed = $state('');
  $effect(() => {
    if (!open) typed = '';
  });
  const makeTrigger = createTriggerProps(() => {});
  const triggerProps = $derived({
    ...makeTrigger({ id: `${uid}-trigger`, popup: 'dialog', open, controls: ids.part('dialog'), onToggle: () => {} }),
    onclick: (e: MouseEvent) => {
      e.stopPropagation();
      open = true;
    },
  });
  const presence = createPresence(() => open);

  /** Escape counts as a cancel; a click on the scrim never dismisses an alert dialog. */
  function onDismiss() {
    // Escape while a request is in flight must not dismiss the dialog.
    if (isPending) return;
    open = false;
    oncancel?.();
  }
</script>

{@render trigger?.(triggerProps)}

{#if presence.present}
  <dialog {...rest}
    id={ids.part('dialog')}
    class="ca-overlay ca-dialog ca-dialog--sm ca-alert-dialog {className}"
    role="alertdialog"
    tabindex="-1"
    data-ca-blur="sheet"
    aria-labelledby={ids.part('title')}
    aria-describedby={[description ? ids.part('description') : '', rest['aria-describedby'] ?? ''].filter(Boolean).join(' ') || undefined}
    aria-busy={isPending}
    data-state={open ? 'open' : 'closed'}
    style="--dialog-max-w:400px"
    {@attach presence.ref}
    {@attach modalLayer(() => ({ onDismiss, outside: false, initial: 'container', closing: !open, history }))}
  >
    <div class="ca-dialog__header">
      <h2 id={ids.part('title')} class="ca-dialog__title">{title}</h2>
    </div>

    {#if description}
      <p id={ids.part('description')} class="ca-dialog__description">
        {#if typeof description === 'string'}{description}{:else}{@render description()}{/if}
      </p>
    {/if}

    {#if children || typeToConfirm !== undefined}
      <div class="ca-dialog__body">
        {@render children?.()}
        {#if typeToConfirm !== undefined}
          <TextField label={t().alertDialog.typeToConfirm(typeToConfirm)} autocomplete="off" bind:value={typed} />
        {/if}
      </div>
    {/if}

    <div class="ca-dialog__actions ca-alert-dialog__actions" data-ca-actions {@attach fitActions}>
      <Button {...cancelProps} variant={cancelVariant} disabled={isPending} onclick={cancel}>{cancelLabel ?? t().alertDialog.cancel}</Button>
      <Button
        {...confirmProps}
        variant={destructive ? 'destructive' : 'filled'}
        disabled={confirmDisabled || (typeToConfirm !== undefined && typed !== typeToConfirm)}
        loading={isPending}
        onclick={confirm}
      >
        {confirmLabel ?? t().alertDialog.confirm}
      </Button>
    </div>
  </dialog>
{/if}
