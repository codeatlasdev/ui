<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { Download, X } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { installPrompt } from '../../i18n/groups/installPrompt.js';
  import { type Env, detectEnv } from '../../pwa/detect.js';
  import { type InstallEvent, type InstallRules, oncePerSession } from '../../pwa/install-rules.js';
  import { announce } from '../../utils/announce.js';
  import { storageGet, storageSet } from '../../utils/local-storage.js';
  import Button from '../Button/Button.svelte';
  import InstallGuide from './InstallGuide.svelte';

  /** The Chromium event: not in `lib.dom`, fired when the page meets the installability criteria. */
  interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  }

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-labelledby'> {
    /**
     * Which prompt to offer. `auto` picks from the browser: the native install button where
     * `beforeinstallprompt` fires (Chromium), the Share-sheet instructions on iOS Safari (it has no
     * install API). Pass `ios` or `native` to force one, e.g. to document or test it.
     * @default "auto"
     */
    mode?: 'auto' | 'native' | 'ios';
    /**
     * When the banner may show: `installRules({ dwellMs, sessions, snoozeDays })` from
     * `@codeatlasdev/ui/pwa`. With rules the banner also offers Not now (hides it for the rules'
     * `snoozeDays`) and Don't show again (permanent), and `dismissDays` is not used. Without them it
     * shows as soon as there is something to offer.
     */
    rules?: InstallRules;
    /** Days the prompt stays hidden after the user dismisses it (without `rules`). @default 14 */
    dismissDays?: number;
    /** `localStorage` key of the dismissal. @default "ca-install-dismissed" */
    storageKey?: string;
    /**
     * Every step of the install funnel, for analytics: `shown`, `accepted`, `dismissed`, `later`,
     * `never`, `installed` and `standalone-open`.
     */
    onevent?: (event: InstallEvent) => void;
    /** Called with the user's choice in the browser's install dialog. */
    onchoice?: (outcome: 'accepted' | 'dismissed') => void;
    /** Called when the user closes the banner with the close button. */
    ondismiss?: () => void;
    class?: string;
  }

  let {
    mode = 'auto',
    rules,
    dismissDays = 14,
    storageKey = 'ca-install-dismissed',
    onevent,
    onchoice,
    ondismiss,
    class: className = '',
    ...rest
  }: Props = $props();

  const t = useMessages(installPrompt);

  let deferred = $state<BeforeInstallPromptEvent | null>(null);
  let ios = $state(false);
  // The steps shown on iOS: the page's own browser, or Safari on an iPhone when `mode="ios"` forces them elsewhere.
  let iosEnv = $state<Pick<Env, 'platform' | 'browser'>>({ platform: 'ios', browser: 'safari' });
  let hidden = $state(true);
  let failed = $state(false);

  // Something to offer, the rules let it show, and the user has not closed it: all three show it.
  let offered = false;
  let allowed = false;
  let closed = false;
  let shown = false;

  function reveal() {
    if (!offered || !allowed || closed || shown) return;
    shown = true;
    hidden = false;
    onevent?.({ type: 'shown' });
  }

  function close() {
    closed = true;
    hidden = true;
  }

  onMount(() => {
    const env = detectEnv();
    if (env.installed) {
      if (oncePerSession('ca-install-standalone')) onevent?.({ type: 'standalone-open' });
      return;
    }
    const until = storageGet<number>(storageKey, 0);
    if (until > Date.now()) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    // Asks the rules again, now and whenever they change (a value moment, a snooze): `null` blocks
    // the banner, a number is the time left of the dwell.
    const schedule = () => {
      clearTimeout(timer);
      const wait = rules ? rules.wait() : 0;
      allowed = wait === 0;
      if (allowed) reveal();
      else if (wait !== null) timer = setTimeout(schedule, wait);
    };

    if (mode === 'ios' || (mode === 'auto' && (env.platform === 'ios' || env.platform === 'ipados'))) {
      ios = true;
      if (env.platform === 'ios' || env.platform === 'ipados') iosEnv = env;
      offered = true;
      schedule();
      const unsubscribe = rules?.subscribe(schedule);
      return () => {
        clearTimeout(timer);
        unsubscribe?.();
      };
    }

    if (mode === 'native') offered = true;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as BeforeInstallPromptEvent;
      offered = true;
      reveal();
    };
    const onInstalled = () => {
      deferred = null;
      rules?.installed();
      close();
      onevent?.({ type: 'installed' });
    };
    addEventListener('beforeinstallprompt', onPrompt);
    addEventListener('appinstalled', onInstalled);
    schedule();
    const unsubscribe = rules?.subscribe(schedule);
    return () => {
      clearTimeout(timer);
      unsubscribe?.();
      removeEventListener('beforeinstallprompt', onPrompt);
      removeEventListener('appinstalled', onInstalled);
    };
  });

  async function install() {
    if (!deferred) return;
    const event = deferred;
    // The event can be used once: drop it while the dialog is open, whatever the user answers.
    deferred = null;
    failed = false;
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      onevent?.({ type: outcome });
      onchoice?.(outcome);
      if (outcome === 'dismissed') rules?.snooze();
      close();
    } catch {
      // `prompt()` throws when the event was already used: free the button and say so.
      deferred = event;
      failed = true;
      announce(t().installPrompt.installFailed, 'assertive');
    }
  }

  function dismiss() {
    if (rules) rules.snooze();
    else storageSet(storageKey, Date.now() + dismissDays * 86_400_000);
    close();
    onevent?.({ type: 'later' });
    ondismiss?.();
  }

  function never() {
    rules?.never();
    close();
    onevent?.({ type: 'never' });
  }
</script>

{#if !hidden}
  <section {...rest} class="ca-install {className}" aria-labelledby="ca-install-title">
    <span class="ca-install__icon" aria-hidden="true"><Download size={20} stroke-width={2} /></span>
    <div class="ca-install__body">
      <p class="ca-install__title" id="ca-install-title">{t().installPrompt.title}</p>
      {#if ios}
        <InstallGuide env={iosEnv} />
      {:else}
        <p class="ca-install__text">{t().installPrompt.description}</p>
      {/if}
      {#if failed}
        <p class="ca-install__error">{t().installPrompt.installFailed}</p>
      {/if}
      {#if rules}
        <div class="ca-install__actions">
          <Button size="sm" variant="ghost" onclick={dismiss}>{t().installPrompt.notNow}</Button>
          <Button size="sm" variant="ghost" onclick={never}>{t().installPrompt.never}</Button>
        </div>
      {/if}
    </div>
    {#if !ios}
      <Button size="sm" onclick={install} disabled={!deferred}>{t().installPrompt.install}</Button>
    {/if}
    <button class="ca-install__close" type="button" aria-label={t().installPrompt.dismiss} onclick={dismiss}>
      <X size={16} />
    </button>
  </section>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-install {
      display: flex;
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ca-space-3);
      padding: var(--ca-space-3) var(--ca-space-3) var(--ca-space-3) var(--ca-space-4);
      border-radius: var(--ca-radius-md);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      box-shadow: var(--ca-shadow-md);
      /* Never under the notch or the home indicator when pinned by the app. */
      padding-inline-end: max(var(--ca-space-3), var(--ca-safe-right));
    }

    .ca-install__icon {
      flex-shrink: 0;
      display: flex;
      color: var(--ca-brand-main);
    }

    .ca-install__body {
      flex: 1 1 calc(var(--ca-space-8) * 5);
      min-width: 0;
    }

    .ca-install__title {
      margin: 0;
      font-size: var(--ca-font-size-body2);
      font-weight: var(--ca-font-weight-semibold);
    }

    .ca-install__text {
      margin: var(--ca-space-0-5) 0 0;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
      line-height: var(--ca-line-height-relaxed);
    }

    .ca-install__error {
      margin: var(--ca-space-1) 0 0;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-error-main);
    }

    .ca-install__actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ca-space-2);
      margin-top: var(--ca-space-2);
    }



    .ca-install__close {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--ca-space-7);
      height: var(--ca-space-7);
      border-radius: var(--ca-radius-sm);
      --ca-edge-focus: currentColor;
      --ca-focus-offset: var(--ca-border-width);
      border: none;
      background: transparent;
      color: inherit;
      cursor: pointer;
      opacity: 0.6;
      transition: opacity var(--ca-duration-fast) var(--ca-ease-standard),
                  background var(--ca-paint-fast) var(--ca-ease-standard);
    }

    .ca-install__close:hover {
      opacity: 1;
      background: var(--ca-action-hover);
    }

    .ca-install__close:focus-visible { opacity: 1; }
}
</style>
