<script lang="ts">
  import { onMount, type ComponentProps } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { offline } from '../i18n/groups/offline.js';
  import Alert from '../components/Alert/Alert.svelte';
  import Button from '../components/Button/Button.svelte';
  import '../components/Dialog/dialog.css';
  import { releaseWatch, type ReleaseWatch } from './release.svelte.js';

  /** Other attributes go to the notice's root `<Alert>`, which forwards them to its element. */
  interface Props extends Omit<ComponentProps<typeof Alert>, 'severity' | 'variant' | 'role' | 'title' | 'class' | 'children'> {
    /** The watcher to follow. Omit it and the notice starts its own `releaseWatch()`. */
    release?: ReleaseWatch;
    /** `banner` spans its container edge to edge; `inline` is a card in the flow. @default "banner" */
    variant?: 'inline' | 'banner';
    class?: string;
  }

  let { release: given, variant = 'banner', class: className = '', ...rest }: Props = $props();

  const t = useMessages(offline);
  const uid = $props.id();
  let own = $state.raw<ReleaseWatch>();
  const release = $derived(given ?? own);
  /** The user pressed Reload with unsaved edits: ask once before losing them. */
  let confirming = $state(false);
  let dismissed = $state(false);

  onMount(() => {
    if (given) return;
    own = releaseWatch();
    return () => own?.stop();
  });

  async function reload(force = false) {
    if (!release) return;
    confirming = (await release.apply({ force })) === 'blocked';
  }
</script>

{#snippet reloadButton(size?: 'sm')}
  <Button {size} fullWidth={!size} tone={confirming ? 'danger' : undefined} onclick={() => reload(confirming)}>{confirming ? t().offline.reloadAnyway : t().offline.reload}</Button>
{/snippet}

{#if release?.required}
  <!-- Too old to keep using: no close button, and Escape does nothing. The platform's own modal: `Dialog` would bring the
       layer code, 16 kB, to every app that shows the notice. A browser closes it on a second Escape whatever `cancel`
       says (#2189), so it opens again. -->
  <dialog
    class="ca-overlay ca-dialog ca-update-notice__required"
    role="alertdialog"
    aria-labelledby="{uid}-title"
    aria-describedby="{uid}-text"
    data-state="open"
    data-ca-blur="sheet"
    {@attach (node) => node.showModal()}
    oncancel={(e) => e.preventDefault()}
    onclose={(e) => e.currentTarget.isConnected && e.currentTarget.showModal()}
  >
    <h2 id="{uid}-title" class="ca-dialog__title">{t().offline.requiredTitle}</h2>
    <p id="{uid}-text" class="ca-update-notice__text">{confirming ? t().offline.unsaved : t().offline.requiredBody}</p>
    {@render reloadButton()}
  </dialog>
{:else if release?.ready && !dismissed}
  <Alert {...rest} severity="info" {variant} role="status" title={t().offline.updateTitle} class="ca-update-notice {className}">
    <p class="ca-update-notice__text">{confirming ? t().offline.unsaved : t().offline.updateBody}</p>
    <div class="ca-update-notice__actions">
      {@render reloadButton('sm')}
      <Button size="sm" variant="ghost" onclick={() => (confirming ? (confirming = false) : (dismissed = true))}>{t().offline.notNow}</Button>
    </div>
  </Alert>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-update-notice__text {
      margin: 0;
    }

    /* Over `dialog.ca-dialog`, whose parts pad themselves. */
    dialog.ca-update-notice__required[open] { display: grid; gap: var(--ca-space-3); padding: var(--ca-space-5); }

    .ca-update-notice__actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ca-space-2);
      margin-top: var(--ca-space-2);
    }
}
</style>
