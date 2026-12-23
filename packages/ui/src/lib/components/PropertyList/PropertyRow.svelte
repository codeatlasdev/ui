<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { tick } from 'svelte';
  import { propertyList } from '../../i18n/groups/propertyList.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import Popover from '../Popover/Popover.svelte';
  import '../bare-button.css';
  import './property-row.css';

  interface EditorArgs {
    /** Closes the editor and returns focus to the row. */
    close: () => void;
    /** Closes the editor, then runs `onsave` (optimistic): the row is pending until it settles. */
    save: (value: unknown) => Promise<void>;
  }

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'onerror' | 'class' | 'aria-busy'> {
    /** Name of the property. Part of the row's accessible name. */
    label: string;
    /** The value: plain text, or a snippet. Leave it out when the property has no value yet. */
    value?: string | Snippet;
    /** Beside the label, outside the row's name: an `InfoTip`. */
    labelEnd?: Snippet;
    /** Colors a value that needs a look. */
    tone?: 'info' | 'success' | 'warning' | 'danger';
    /** Makes the row editable: the content of the popover (or of the row, with `inline`). */
    editor?: Snippet<[EditorArgs]>;
    /** Edit in the row itself instead of a popover (text, money). */
    inline?: boolean;
    /** The invitation of an editable row with no value. Default: Add. */
    empty?: string;
    /** Per-row actions (copy, call, open): shown on hover and focus, always on touch. */
    actions?: Snippet;
    /** Called by `save(value)`. Resolve `false` or throw to refuse. */
    onsave?: (value: unknown) => Promise<boolean | void> | boolean | void;
    /** `onsave` refused or threw: put the old value back and tell the user. */
    onerror?: (error: unknown) => void;
    /** Bindable. The editor is open. */
    open?: boolean;
    class?: string;
  }

  let {
    label,
    value,
    labelEnd,
    tone,
    editor,
    inline = false,
    empty,
    actions,
    onsave,
    onerror,
    open = $bindable(false),
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(propertyList);
  const uid = $props.id();
  let pending = $state(false);
  let trigger = $state<HTMLElement>();

  async function closeInline() {
    open = false;
    await tick();
    trigger?.focus({ preventScroll: true });
  }

  async function run(v: unknown, close: () => void) {
    close();
    if (!onsave) return;
    pending = true;
    try {
      if ((await onsave(v)) === false) onerror?.(new Error('refused'));
    } catch (e) {
      onerror?.(e);
    } finally {
      pending = false;
    }
  }

  // An inline editor takes focus when it opens; Esc inside it cancels it; a listbox or menu inside handles its own Esc first.
  const escape = (node: HTMLElement) => {
    node.querySelector<HTMLElement>('input, textarea, select, button, [tabindex]')?.focus({ preventScroll: true });
    const onkey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      void closeInline();
    };
    node.addEventListener('keydown', onkey);
    return () => node.removeEventListener('keydown', onkey);
  };
</script>

{#snippet shown()}{#if typeof value === 'string'}{value}{:else if value}{@render value()}{/if}{/snippet}

<!-- The value as a button: opens the inline editor (`onclick`) or the popover (its trigger attributes). -->
{#snippet editButton(props: Record<string, unknown>)}
  <button type="button" class="ca-property-row__button ca-x-bare-button" {...props} aria-labelledby="{uid}-label {uid}-value" bind:this={trigger}>
    <span id="{uid}-value" class={value ? 'ca-property-row__text' : 'ca-property-row__text ca-property-row__text--empty'}>
      {#if value}{@render shown()}{:else}{empty ?? t().propertyList.add}{/if}
    </span>
  </button>
{/snippet}

<div {...rest} class="ca-property-row {className}" data-tone={tone} data-pending={pending ? '' : undefined} aria-busy={pending || undefined}>
  <dt class="ca-property-row__label">
    <span id="{uid}-label">{label}</span>
    {@render labelEnd?.()}
  </dt>
  <dd class="ca-property-row__value">
    {#if !editor}
      {#if value}
        <span class="ca-property-row__text">{@render shown()}</span>
      {:else}
        <span class="ca-property-row__text ca-property-row__text--empty" aria-hidden="true">—</span>
        <span class="ca-sr-only">{t().propertyList.noValue}</span>
      {/if}
    {:else if inline}
      {#if open}
        <div class="ca-property-row__inline" role="group" aria-labelledby="{uid}-label" {@attach escape}>
          {@render editor({ close: closeInline, save: (v) => run(v, closeInline) })}
        </div>
      {:else}
        {@render editButton({ onclick: () => (open = true) })}
      {/if}
    {:else}
      <Popover bind:open side="bottom" align="start" {label}>
        {#snippet triggerChild(props)}{@render editButton(props)}{/snippet}
        {#snippet children({ close })}
          {@render editor({ close, save: (v) => run(v, close) })}
        {/snippet}
      </Popover>
    {/if}
  </dd>
  {#if actions}<dd class="ca-property-row__actions">{@render actions()}</dd>{/if}
</div>
