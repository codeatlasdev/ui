<script lang="ts">
  import { onMount, type ComponentProps } from 'svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { offline } from '../i18n/groups/offline.js';
  import Alert from '../components/Alert/Alert.svelte';
  import Button from '../components/Button/Button.svelte';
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
  /** A required update stepped aside so the form can be saved; the next submit blocks again. */
  let saving = $state(false);

  let Required = $state.raw<typeof import('./RequiredUpdate.svelte').default>();

  onMount(() => {
    // Fetched now, from the running build: after the deploy that requires it, the file may be gone.
    void import('./RequiredUpdate.svelte').then((m) => (Required = m.default));
    if (given) return;
    own = releaseWatch();
    return () => own?.stop();
  });

  async function reload(force = false) {
    if (!release) return;
    confirming = (await release.apply({ force })) === 'blocked';
    saving ||= confirming && release.required;
  }
</script>

{#snippet reloadButton(size?: 'sm')}
  <Button {size} fullWidth={!size} tone={confirming ? 'danger' : undefined} onclick={() => reload(confirming)}>{confirming ? t().offline.reloadAnyway : t().offline.reload}</Button>
{/snippet}

<svelte:document onsubmitcapture={() => (saving = confirming = false)} />

{#if Required && release?.required && !saving}
  <Required onreload={() => reload()} />
{:else if release?.ready && (saving || release.required || !dismissed)}
  <Alert {...rest} severity="info" {variant} role="status" title={t().offline[release.required ? 'requiredTitle' : 'updateTitle']} class="ca-update-notice {className}">
    <p class="ca-update-notice__text">{release.required ? `${t().offline.requiredBody} ` : ''}{confirming ? t().offline.unsaved : release.required ? '' : t().offline.updateBody}</p>
    <div class="ca-update-notice__actions">
      {@render reloadButton('sm')}
      {#if confirming || !release.required}
        <Button size="sm" variant="ghost" onclick={() => (confirming ? (confirming = false) : (dismissed = true))}>{t().offline.notNow}</Button>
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

    .ca-update-notice__actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ca-space-2);
      margin-top: var(--ca-space-2);
    }
}
</style>
