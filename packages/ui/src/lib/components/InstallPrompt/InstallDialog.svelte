<script lang="ts">
  /**
   * InstallDialog: how to install the app, in a dialog the app opens itself (a menu item, a help page), where
   * `InstallPrompt` is a banner that shows on its own rules. An optional `media` (a short video of the steps) and
   * the `InstallGuide` of this browser and system. It renders a `Dialog`, which owns the root and takes the other
   * attributes.
   *
   *   <Button onclick={() => (open = true)}>Install the app</Button>
   *   <InstallDialog bind:open>
   *     {#snippet media()}<video src="/install-ios.mp4" controls muted playsinline></video>{/snippet}
   *   </InstallDialog>
   */
  import type { ComponentProps, Snippet } from 'svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { installPrompt } from '../../i18n/groups/installPrompt.js';
  import type { Env } from '../../pwa/detect.js';
  import Dialog from '../Dialog/Dialog.svelte';
  import InstallGuide from './InstallGuide.svelte';

  interface Props extends Omit<ComponentProps<typeof Dialog>, 'open' | 'children' | 'title'> {
    open?: boolean;
    /** The dialog title. Default: the catalog's "Install this app". */
    title?: string;
    /** Above the steps: a video or a picture of the install. */
    media?: Snippet;
    /** The browser and system to show the steps of. Default: this page's. */
    env?: Pick<Env, 'platform' | 'browser'>;
  }

  let { open = $bindable(false), title, media, env, ...rest }: Props = $props();

  const t = useMessages(installPrompt);
</script>

<Dialog {...rest} bind:open title={title ?? t().installPrompt.title}>
  {#if media}<div class="ca-install-dialog__media">{@render media()}</div>{/if}
  <InstallGuide {env} />
</Dialog>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-install-dialog__media { margin-block-end: var(--ca-space-4); }
    .ca-install-dialog__media :global(:where(video, img)) { display: block; inline-size: 100%; block-size: auto; border-radius: var(--ca-radius-md); }
}
</style>
