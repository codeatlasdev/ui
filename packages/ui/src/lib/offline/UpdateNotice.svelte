<script lang="ts">
  import { onMount, type ComponentProps } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { offline } from '../i18n/groups/offline.js';
  import Alert from '../components/Alert/Alert.svelte';
  import Button from '../components/Button/Button.svelte';
  import Dialog from '../components/Dialog/Dialog.svelte';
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

{#if release?.required}
  <!-- Too old to keep using: no close button, and Escape is ignored (the setter drops it). -->
  <Dialog bind:open={() => true, () => {}} chromeless history={false} size="sm" title={t().offline.requiredTitle}>
    <div class="ca-update-notice__required">
      <p class="ca-update-notice__title" aria-hidden="true">{t().offline.requiredTitle}</p>
      <p class="ca-update-notice__text">{confirming ? t().offline.unsaved : t().offline.requiredBody}</p>
      <Button fullWidth tone={confirming ? 'danger' : undefined} onclick={() => reload(confirming)}>{confirming ? t().offline.reloadAnyway : t().offline.reload}</Button>
    </div>
  </Dialog>
{:else if release?.ready && !dismissed}
  <Alert {...rest} severity="info" {variant} role="status" title={t().offline.updateTitle} class="ca-update-notice {className}">
    <p class="ca-update-notice__text">{confirming ? t().offline.unsaved : t().offline.updateBody}</p>
    <div class="ca-update-notice__actions">
      {#if confirming}
        <Button size="sm" variant="filled" tone="danger" onclick={() => reload(true)}>{t().offline.reloadAnyway}</Button>
        <Button size="sm" variant="ghost" onclick={() => (confirming = false)}>{t().offline.notNow}</Button>
      {:else}
        <Button size="sm" onclick={() => reload()}>{t().offline.reload}</Button>
        <Button size="sm" variant="ghost" onclick={() => (dismissed = true)}>{t().offline.notNow}</Button>
      {/if}
    </div>
  </Alert>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-update-notice__text {
      margin: 0;
    }

    .ca-update-notice__required { display: grid; gap: var(--ca-space-3); padding: var(--ca-space-5); }
    .ca-update-notice__title { margin: 0; font-size: var(--ca-font-size-h5); font-weight: var(--ca-font-weight-heading); }

    .ca-update-notice__actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ca-space-2);
      margin-top: var(--ca-space-2);
    }
}
</style>
