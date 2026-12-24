<script lang="ts">
  /** A drawing of the screen a step happens on, with the control to use highlighted. Decorative: the step's text is the instruction. */
  import { Download, EllipsisVertical, Share, SquarePlus } from '@lucide/svelte';
  import type { InstallGuide } from '../../pwa/install-steps.js';

  interface Props {
    /** A step id of `installGuide`. */
    id: string;
    device: InstallGuide['device'];
  }

  let { id, device }: Props = $props();

  const kind = $derived(
    ['share', 'browser-share', 'mac-share', 'menu', 'address-icon'].includes(id)
      ? 'bar'
      : ['add-home', 'add-dock', 'install-app'].includes(id)
        ? 'list'
        : 'dialog'
  );
  // Where the highlighted control sits in a bar: the toolbar's end on a computer and in Android's top bar,
  // the middle of iOS Safari's bottom toolbar.
  const at = $derived(id === 'share' ? 'center' : 'end');
</script>

<div class="ca-install-mock" data-device={device} data-kind={kind} aria-hidden="true">
  {#if kind === 'bar'}
    <div class="ca-install-mock__bar" data-at={at} data-bottom={id === 'share' ? '' : undefined}>
      <span class="ca-install-mock__pill"></span>
      <span class="ca-install-mock__hit">
        {#if id === 'address-icon'}<Download size={14} />
        {:else if id === 'menu'}<EllipsisVertical size={14} />
        {:else}<Share size={14} />{/if}
      </span>
      {#if id === 'share'}<span class="ca-install-mock__dot"></span><span class="ca-install-mock__dot"></span>{/if}
    </div>
  {:else if kind === 'list'}
    <div class="ca-install-mock__list">
      <span class="ca-install-mock__row"></span>
      <span class="ca-install-mock__row ca-install-mock__row--hit">
        <span class="ca-install-mock__icon">{#if id === 'install-app'}<Download size={14} />{:else}<SquarePlus size={14} />{/if}</span>
        <span class="ca-install-mock__line"></span>
      </span>
      <span class="ca-install-mock__row"></span>
    </div>
  {:else}
    <div class="ca-install-mock__dialog">
      <span class="ca-install-mock__line ca-install-mock__line--wide"></span>
      <span class="ca-install-mock__line"></span>
      <span class="ca-install-mock__buttons"><span class="ca-install-mock__btn"></span><span class="ca-install-mock__btn ca-install-mock__btn--hit"></span></span>
    </div>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-install-mock {
      display: grid;
      align-items: center;
      min-height: var(--ca-space-16);
      padding: var(--ca-space-3);
      border-radius: var(--ca-radius-md);
      background: var(--ca-surface-sunken);
      border: var(--ca-border-width) solid var(--ca-outline-default);
    }
    .ca-install-mock__bar {
      display: flex;
      align-items: center;
      gap: var(--ca-space-2);
      padding: var(--ca-space-2);
      border-radius: var(--ca-radius-pill);
      background: var(--ca-surface-raised);
    }
    .ca-install-mock__bar[data-at="center"] { justify-content: space-around; }
    .ca-install-mock__pill { flex: 1; height: var(--ca-space-2); border-radius: var(--ca-radius-pill); background: var(--ca-action-hover); }
    .ca-install-mock__bar[data-at="center"] .ca-install-mock__pill { flex: 0 0 var(--ca-space-6); }
    .ca-install-mock__dot { inline-size: var(--ca-space-3); block-size: var(--ca-space-3); border-radius: var(--ca-radius-xs); background: var(--ca-action-hover); }
    .ca-install-mock__hit,
    .ca-install-mock__icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      inline-size: var(--ca-space-7);
      block-size: var(--ca-space-7);
      border-radius: var(--ca-radius-round, 50%);
      color: var(--ca-brand-text);
      background: color-mix(in oklab, var(--ca-brand-main) 16%, transparent);
      box-shadow: 0 0 0 var(--ca-border-width-strong) var(--ca-brand-main);
    }
    .ca-install-mock__list { display: grid; gap: var(--ca-space-1); padding: var(--ca-space-1); border-radius: var(--ca-radius-md); background: var(--ca-surface-raised); }
    .ca-install-mock__row { display: flex; align-items: center; gap: var(--ca-space-2); block-size: var(--ca-space-7); padding-inline: var(--ca-space-2); border-radius: var(--ca-radius-sm); }
    .ca-install-mock__row:not(.ca-install-mock__row--hit) { background: var(--ca-action-hover); opacity: var(--ca-install-mock-row-hit-opacity, 0.6); }
    .ca-install-mock__row--hit { background: color-mix(in oklab, var(--ca-brand-main) 12%, transparent); }
    .ca-install-mock__row--hit .ca-install-mock__icon { box-shadow: none; background: none; }
    .ca-install-mock__line { block-size: var(--ca-space-2); inline-size: 40%; border-radius: var(--ca-radius-pill); background: var(--ca-outline-control); }
    .ca-install-mock__line--wide { inline-size: 70%; }
    .ca-install-mock__dialog { display: grid; gap: var(--ca-space-2); justify-items: start; padding: var(--ca-space-3); border-radius: var(--ca-radius-md); background: var(--ca-surface-raised); }
    .ca-install-mock__buttons { display: flex; gap: var(--ca-space-2); justify-self: end; margin-top: var(--ca-space-1); }
    .ca-install-mock__btn { inline-size: var(--ca-space-12); block-size: var(--ca-space-6); border-radius: var(--ca-radius-sm); background: var(--ca-action-hover); }
    .ca-install-mock__btn--hit { background: var(--ca-brand-fill); box-shadow: 0 0 0 var(--ca-border-width-strong) var(--ca-brand-main); }
    @media (forced-colors: active) {
      .ca-install-mock__hit, .ca-install-mock__icon, .ca-install-mock__btn--hit { forced-color-adjust: none; outline: var(--ca-border-width-strong) solid Highlight; }
    }
}
</style>
