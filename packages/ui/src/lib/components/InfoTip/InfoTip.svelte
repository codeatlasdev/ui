<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { Snippet } from 'svelte';
  import Popover from '../Popover/Popover.svelte';
  /**
   * InfoTip: an (i) button that explains a term or a number. Unlike a Tooltip it also works on touch:
   * a tap opens it, a second tap or a tap elsewhere closes it. With a keyboard, focus opens it and
   * Escape or blur closes it; with a mouse, hover opens it. The trigger is a 44px target on touch screens.
   *
   *   <span>Conversion <InfoTip content="Won deals divided by closed deals." /></span>
   */
  import { chain } from '../../utils/chain.js';
  import { routed } from '../../utils/route-link.js';
  import { Info } from '@lucide/svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { modalBlocks } from '../../primitives/index.js';
  import { uid } from '../../utils/index.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { infoTip } from '../../i18n/groups/infoTip.js';
  import FloatingLayer from '../Popover/FloatingLayer.svelte';
  const t = useMessages(infoTip);

  /** Other attributes go to the trigger `<button>`. */
  interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'type' | 'aria-label'> {
    /** The explanation. Plain text. */
    content?: string;
    /** A "learn more" link under the text. It makes the tip a popover: opened by click, Escape closes it. */
    link?: { href: string; label: string };
    /** Rich content under the text (also a popover). */
    children?: Snippet;
    /** Accessible name of the button. Default: "More information" from the i18n catalog. */
    label?: string;
    side?: 'top' | 'bottom' | 'left' | 'right';
    class?: string;
  }

  let { content, link, children: body, label, side = 'top', class: className = '', ...rest }: Props = $props();

  const id = uid('info');
  let open = $state(false);
  let anchor = $state<HTMLButtonElement | null>(null);
  // The pointer that last pressed the button: a tap toggles, a click from a mouse or the keyboard only opens.
  let touch = false;

  const onenter = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && anchor && !modalBlocks(anchor)) open = true;
  };
  const onleave = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && !anchor?.matches(':focus-visible')) open = false;
  };
  const onfocus = () => {
    if (anchor?.matches(':focus-visible')) open = true;
  };
  const onclick = () => {
    open = touch ? !open : true;
    touch = false;
  };
</script>

{#if link || body}
  <!-- Something to click inside: a popover, not a tooltip. -->
  <Popover {side} label={label ?? t().infoTip.label}>
    {#snippet triggerChild(props)}
    <button
      {...rest}
      {...props}
      type="button"
      id={rest.id ?? (props.id as string)}
      onclick={chain(rest.onclick, props.onclick as (e: MouseEvent) => void)}
      onkeydown={chain(rest.onkeydown, props.onkeydown as (e: KeyboardEvent) => void)}
      class="ca-info-tip {className}"
      aria-label={label ?? t().infoTip.label}
    >
      <Info size={16} stroke-width={1.75} aria-hidden="true" />
    </button>
    {/snippet}
    {#snippet children(_)}
      <div class="ca-info-tip__rich">
        {#if content}<p>{content}</p>{/if}
        {@render body?.()}
        {#if link}<a class="ca-link" href={linkUrl(link.href)} onclick={routed()}>{link.label}</a>{/if}
      </div>
    {/snippet}
  </Popover>
{:else}
<button
  {...rest}
  bind:this={anchor}
  type="button"
  class="ca-info-tip {className}"
  aria-label={label ?? t().infoTip.label}
  aria-describedby={[open ? id : undefined, rest['aria-describedby']].filter(Boolean).join(' ') || undefined}
  data-state={open ? 'open' : 'closed'}
  onpointerdown={chain(rest.onpointerdown, (e) => (touch = e.pointerType === 'touch'))}
  onpointerenter={chain(rest.onpointerenter, onenter)}
  onpointerleave={chain(rest.onpointerleave, onleave)}
  onfocus={chain(rest.onfocus, onfocus)}
  onblur={chain(rest.onblur, () => (open = false))}
  onclick={chain(rest.onclick, onclick)}
>
  <Info size={16} stroke-width={1.75} aria-hidden="true" />
</button>

<FloatingLayer
  {anchor}
  {open}
  {side}
  align="center"
  sideOffset={6}
  onDismiss={() => (open = false)}
  {id}
  role="tooltip"
  class="ca-info-tip-content"
  blur="tooltip"
>
  {content}
</FloatingLayer>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-info-tip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      width: var(--ca-space-5);
      height: var(--ca-space-5);
      padding: 0;
      border: none;
      border-radius: var(--ca-radius-pill);
      background: transparent;
      color: var(--ca-text-secondary);
      vertical-align: middle;
    }
    .ca-info-tip:hover,
    .ca-info-tip[data-state='open'] { color: var(--ca-text-primary); }

    /* A tap lands on the invisible 44px square, not on the 20px icon. */
    @media (pointer: coarse) {
      .ca-info-tip { position: relative; }
      .ca-info-tip::after {
        content: '';
        position: absolute;
        top: 50%;
        left: 50%;
        width: max(100%, var(--ca-touch-target));
        height: max(100%, var(--ca-touch-target));
        translate: -50% -50%;
      }
    }

    .ca-info-tip__rich { display: grid; gap: var(--ca-space-2); max-width: var(--ca-info-tip-rich-max-width, 16rem); font-size: var(--ca-font-size-body2); line-height: var(--ca-line-height-body); }
    .ca-info-tip__rich p { margin: 0; }

    /* Same surface as a Tooltip. */
    :global(.ca-info-tip-content) {
      background: var(--ca-tooltip-bg);
      border: var(--ca-border-width) solid var(--ca-glass-border);
      border-radius: var(--ca-radius-sm);
      padding: var(--ca-space-1-5) var(--ca-space-2-5);
      font-size: var(--ca-font-size-caption);
      color: var(--ca-tooltip-fg);
      --ca-info-tip-max-width: 240px;
      max-width: var(--ca-info-tip-max-width);
      box-shadow: var(--ca-shadow-md);
      line-height: var(--ca-line-height-body);
      animation: ca-info-tip-in var(--ca-enter-fast) var(--ca-ease-decelerate);
    }
    :global(.ca-info-tip-content[data-state='closed']) {
      animation: ca-info-tip-out var(--ca-enter-fast) var(--ca-ease-standard);
    }
    @keyframes ca-info-tip-in {
      from { opacity: 0; transform: scale(0.94); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes ca-info-tip-out {
      from { opacity: 1; transform: scale(1); }
      to { opacity: 0; transform: scale(0.94); }
    }
}
</style>
