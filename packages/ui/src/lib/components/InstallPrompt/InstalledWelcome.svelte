<script lang="ts">
  /**
   * InstalledWelcome: a one-time card for the first time the installed app is opened (from the home
   * screen or the launcher). It shows only in an installed window (`display-mode: standalone`, the iOS
   * Home Screen, an Android app), once per `storageKey`, and says nothing in a browser tab.
   *
   *   <InstalledWelcome onclose={() => analytics.track("install:welcome")} />
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { CircleCheck } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { installPrompt } from '../../i18n/groups/installPrompt.js';
  import { detectEnv } from '../../pwa/detect.js';
  import { storageGet, storageSet } from '../../utils/local-storage.js';
  import Button from '../Button/Button.svelte';

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'onclose' | 'class' | 'aria-labelledby'> {
    /** `localStorage` key that remembers it was shown. @default "ca-install-welcomed" */
    storageKey?: string;
    /** Called when the user closes the card. */
    onclose?: () => void;
    class?: string;
  }

  let { storageKey = 'ca-install-welcomed', onclose, class: className = '', ...rest }: Props = $props();

  const t = useMessages(installPrompt);
  let open = $state(false);

  onMount(() => {
    if (detectEnv().installed && !storageGet<boolean>(storageKey, false)) open = true;
  });

  function close() {
    storageSet(storageKey, true);
    open = false;
    onclose?.();
  }
</script>

{#if open}
  <section {...rest} class="ca-install-welcome {className}" aria-labelledby="ca-install-welcome-title">
    <span class="ca-install-welcome__icon" aria-hidden="true"><CircleCheck size={24} /></span>
    <div class="ca-install-welcome__body">
      <p class="ca-install-welcome__title" id="ca-install-welcome-title">{t().installPrompt.welcome.title}</p>
      <p class="ca-install-welcome__text">{t().installPrompt.welcome.description}</p>
    </div>
    <Button size="sm" onclick={close}>{t().installPrompt.welcome.close}</Button>
  </section>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-install-welcome {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-3);
      padding: var(--ca-space-3) var(--ca-space-4);
      border-radius: var(--ca-radius-md);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      box-shadow: var(--ca-shadow-md);
    }
    .ca-install-welcome__icon { display: flex; flex-shrink: 0; color: var(--ca-semantic-success); }
    .ca-install-welcome__body { flex: 1 1 calc(var(--ca-space-8) * 5); min-width: 0; }
    .ca-install-welcome__title { margin: 0; font-size: var(--ca-font-size-body2); font-weight: var(--ca-font-weight-semibold); }
    .ca-install-welcome__text { margin: var(--ca-space-0-5) 0 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); line-height: var(--ca-line-height-relaxed); }
}
</style>
