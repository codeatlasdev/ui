<script lang="ts">
  import { X } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appShell } from '../../i18n/groups/appShell.js';
  import { modalLayer } from '../Dialog/modal-layer.svelte.js';
  import './bottom-nav-more.css';
  import { type NavModule, startsGroup } from './types.js';
  const t = useMessages(appShell);

  /** BottomNav's built-in "More". Internal: its classes are BottomNav's (bottom-nav-more.css). */
  let { rest, restIdx, hrefOf, name, current, body, overflow, onpick, onclose }: {
    rest: NavModule[];
    /** Where each of `rest` sits in the bar's modules. */
    restIdx: number[];
    hrefOf: (i: number) => string | undefined;
    name: (mod: NavModule) => string;
    current: number;
    body: Snippet<[NavModule, number]>;
    overflow?: Snippet;
    onpick: (e: MouseEvent, i: number) => void;
    onclose: () => void;
  } = $props();

  const titleId = $props.id();
</script>

<!-- A modal layer like any other, so Back, Escape and the scrim close it (#2851). No exit animation, no swipe: that
     is NavMoreSheet. This file is a chunk of its own: the shell's first paint carries none of the layer engine. -->
<dialog
  class="ca-bottom-nav__dialog"
  tabindex="-1" aria-labelledby={titleId}
  data-ca-blur="sheet"
  {@attach modalLayer(() => ({ onDismiss: onclose }))}
>
  <div class="ca-bottom-nav__dialog-head">
    <h2 id={titleId} class="ca-bottom-nav__dialog-title">{t().appShell.more}</h2>
    <button type="button" class="ca-bottom-nav__dialog-close" aria-label={t().appShell.closeMore} onclick={onclose}>
      <X size={18} aria-hidden="true" />
    </button>
  </div>
  <ul class="ca-bottom-nav__more" role="list">
    {#each rest as mod, j (restIdx[j])}
      {@const i = restIdx[j]}
      {@const href = hrefOf(i)}
      <li class={{ 'ca-bottom-nav__more-li--group-start': startsGroup(rest, j) }}>
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <svelte:element
          this={href === undefined ? 'button' : 'a'}
          class={['ca-bottom-nav__more-btn', { 'ca-bottom-nav__more-btn--active': i === current }]}
          type={href === undefined ? 'button' : undefined}
          {href}
          aria-label={name(mod)}
          aria-current={i === current ? 'page' : undefined}
          onclick={(e: MouseEvent) => onpick(e, i)}
        >{@render body(mod, i)}</svelte:element>
      </li>
    {/each}
  </ul>
  {#if overflow}
    <div class="ca-bottom-nav__more-extra">{@render overflow()}</div>
  {/if}
</dialog>
