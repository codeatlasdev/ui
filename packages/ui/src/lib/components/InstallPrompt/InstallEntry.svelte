<script lang="ts">
  /**
   * InstallEntry: a permanent "Install app" row for a settings or help screen. Where the browser can install by
   * itself the press opens its own dialog; elsewhere it opens the steps of this browser; inside an in-app browser
   * it leaves for a real one. It ignores the banner's snooze and renders nothing in an installed app.
   *
   *   <SettingGroup><InstallEntry /></SettingGroup>
   */
  import { Download } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { installPrompt } from '../../i18n/groups/installPrompt.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { type Env, detectEnv } from '../../pwa/detect.js';
  import { openInBrowser } from '../../pwa/in-app.js';
  import { installState, takeInstall, watchInstall } from '../../pwa/install-event.js';
  import type { InstallEvent } from '../../pwa/install-rules.js';
  import { installGuide } from '../../pwa/install-steps.js';
  import { announce } from '../../utils/announce.js';
  import SettingItem from '../SettingItem/SettingItem.svelte';
  import InstallDialog from './InstallDialog.svelte';

  interface Props {
    /** Title of the row. Default: "Install app". */
    label?: string;
    /** The line under it. Default: what a press does in this browser. */
    description?: string;
    /** The browser and system to act for. Default: this page's. */
    env?: Env;
    /** `accepted` and `dismissed` from the browser's own dialog, for analytics. */
    onevent?: (event: InstallEvent) => void;
    class?: string;
  }

  let { label, description, env: given, onevent, class: className }: Props = $props();

  const t = useMessages(installPrompt);
  let env = $state<Env>();
  let native = $state(false);
  let installed = $state(false);
  let open = $state(false);
  let outcome = $state<string>();

  onMount(() => {
    env = given ?? detectEnv();
    return watchInstall(() => {
      const state = installState();
      native = !!state.deferred;
      installed = state.installed;
    });
  });

  const way = $derived(!env ? undefined : native ? 'native' : env.inApp ? 'in-app' : installGuide(env) ? 'steps' : 'none');

  async function press() {
    if (way === 'steps') return (open = true);
    if (way === 'in-app') {
      const result = await openInBrowser(undefined, { platform: env!.platform });
      outcome = result === 'intent' ? undefined : result === 'copied' ? t().installPrompt.entry.copied : t().installPrompt.entry.copyFailed;
      if (outcome) announce(outcome);
      return;
    }
    const event = installState().deferred;
    if (!event) return;
    takeInstall();
    try {
      await event.prompt();
      onevent?.({ type: (await event.userChoice).outcome });
    } catch {
      outcome = t().installPrompt.installFailed;
      announce(outcome, 'assertive');
    }
  }
</script>

{#snippet icon()}<Download size={20} />{/snippet}

{#if way && env && !env.installed && !installed}
  <SettingItem
    class={['ca-install-entry', className].filter(Boolean).join(' ')}
    label={label ?? t().installPrompt.entry.label}
    description={outcome ?? description ?? t().installPrompt.entry[way]}
    {icon}
    onclick={way === 'none' ? undefined : press}
  />
  {#if way === 'steps'}<InstallDialog bind:open {env} />{/if}
{/if}
