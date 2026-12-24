<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { onDestroy, untrack } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { aiChat } from '../../i18n/groups/aiChat.js';
  import Collapsible from '../Collapsible/Collapsible.svelte';
  const t = useMessages(aiChat);

  /**
   * Reasoning: the model's thinking, from a `reasoning` part of the stream (tags like `<thinking>` in the
   * text are for your backend to turn into parts; the kit does not parse them). While `streaming` it
   * says "Thinking…" with the text open; when the stream ends it reads "Thought for N s" (or "less than
   * 1 s") and folds within 400 ms, without moving focus. A polite status speaks the change once, never
   * per chunk. The shimmer stops under `prefers-reduced-motion`.
   *
   * Usage:
   *   <Reasoning streaming={part.state === 'streaming'} durationMs={elapsed}>{part.text}</Reasoning>
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> {
    streaming?: boolean;
    /** How long the model thought, in milliseconds. Unset while unknown: the title is just "Reasoning". */
    durationMs?: number;
    /** The text is shown. Bindable. Opens while streaming, folds after it. */
    open?: boolean;
    children?: Snippet;
    class?: string;
  }
  let { streaming = false, durationMs, open = $bindable(untrack(() => streaming)), children, class: className = '', ...rest }: Props = $props();

  const FOLD_MS = 400;
  const title = $derived(
    streaming
      ? t().aiChat.reasoning.thinking
      : durationMs === undefined
        ? t().aiChat.reasoning.title
        : durationMs < 1000
          ? t().aiChat.reasoning.brief
          : t().aiChat.reasoning.thought(Math.round(durationMs / 1000))
  );

  let timer: ReturnType<typeof setTimeout> | undefined;
  let was = untrack(() => streaming);
  $effect(() => {
    const now = streaming;
    if (now === was) return;
    was = now;
    clearTimeout(timer);
    if (now) open = true;
    else timer = setTimeout(() => (open = false), FOLD_MS);
  });
  onDestroy(() => clearTimeout(timer));
</script>

<div {...rest} class={['ca-reasoning', className, { 'ca-reasoning--streaming': streaming }]}>
  <span class="ca-sr-only" role="status" aria-live="polite">{title}</span>
  {#if streaming}<span class="ca-reasoning__shimmer" aria-hidden="true"></span>{/if}
  <Collapsible {title} bind:open variant="flush">{@render children?.()}</Collapsible>
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-reasoning { position: relative; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
    .ca-reasoning__shimmer {
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      block-size: var(--ca-border-width-strong);
      overflow: hidden;
      border-radius: var(--ca-radius-pill);
      animation: ca-reasoning-shimmer var(--ca-reasoning-shimmer-duration, 1.6s) linear infinite;
      background: linear-gradient(90deg, transparent, var(--ca-brand-fill), transparent);
      inline-size: 40%;
    }
    @keyframes ca-reasoning-shimmer {
      from { transform: translateX(-100%); }
      to { transform: translateX(250%); }
    }
    @media (prefers-reduced-motion: reduce) {
      .ca-reasoning__shimmer { animation: none; }
    }
}
</style>
