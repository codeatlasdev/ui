<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Check, Lock } from '@lucide/svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import Button from '../components/Button/Button.svelte';
  import StickyActions from '../components/StickyActions/StickyActions.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { consentScreen } from '../i18n/groups/consentScreen.js';
  import { announce } from '../utils/announce.js';
  import AppLinkHeader from './AppLinkHeader.svelte';
  import PermissionList, { type Permission } from './PermissionList.svelte';
  import RedirectHostCard from './RedirectHostCard.svelte';
  import UnverifiedAppAlert from './UnverifiedAppAlert.svelte';
  const t = useMessages(consentScreen);

  /**
   * ConsentScreen: the "allow this app to connect" screen, presentation only. It shows both sides of the
   * link, the host the person returns to, an "unverified app" warning when `verified` is false, the
   * permissions with their risk, a slot for the choices (organization, which resources), a strip of security
   * promises and Allow / Deny (fixed to the bottom on a phone). It holds no OAuth logic: you run the flow in
   * `onallow` / `ondeny` and set `status`.
   *
   * <ConsentScreen app={{ name: "Claude" }} product={{ name: "Wi" }} returnHost={hostOf(uri)} {permissions}
   *   verified={false} status={status} onallow={approve} ondeny={deny} />
   */
  interface Party {
    name: string;
    src?: string;
  }
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children' | 'title'> {
    app: Party;
    product: Party;
    permissions: Permission[];
    /** The host the person returns to. */
    returnHost: string;
    /** The host that published the app. */
    publisher?: string;
    /** `false` shows the unverified-app warning. Default true. */
    verified?: boolean;
    /** `idle`, `working` (Allow shows its spinner and both buttons wait) or `success` (an animated check, then you redirect). */
    status?: 'idle' | 'working' | 'success';
    onallow?: () => void;
    ondeny?: () => void;
    /** Heading. Default "Connect {app} to {product}". */
    title?: string;
    /** Security promises under the permissions. Default: two lines on access and password. */
    promises?: string[];
    /** Organization and resource choices, between the permissions and the promises. */
    choices?: Snippet;
    class?: string;
  }

  let {
    app,
    product,
    permissions,
    returnHost,
    publisher,
    verified = true,
    status = 'idle',
    onallow,
    ondeny,
    title,
    promises,
    choices,
    class: className = '',
    ...rest
  }: Props = $props();

  const lines = $derived(promises ?? [t().consentScreen.promiseRevoke, t().consentScreen.promisePassword]);
  const done = $derived(status === 'success');

  $effect(() => {
    if (status === 'success') announce(t().consentScreen.success(app.name));
  });
</script>

<section {...rest} class="ca-consent {className}" aria-labelledby="ca-consent-title" data-status={status}>
  <AppLinkHeader {app} {product} settled={status !== 'idle'} />
  <h1 id="ca-consent-title" class="ca-consent__title">{title ?? t().consentScreen.title(app.name, product.name)}</h1>

  {#if done}
    <div class="ca-consent__success">
      <span class="ca-consent__check" aria-hidden="true"><Check size={32} stroke-width={2.5} /></span>
      <p>{t().consentScreen.success(app.name)}</p>
    </div>
  {:else}
    {#if !verified}<UnverifiedAppAlert host={returnHost} />{/if}
    <RedirectHostCard host={returnHost} {publisher} />
    <h2 class="ca-consent__heading">{t().consentScreen.permissions}</h2>
    <PermissionList items={permissions} />
    {@render choices?.()}
    <ul class="ca-consent__promises" aria-label={t().consentScreen.promisesLabel}>
      {#each lines as line (line)}
        <li><Lock size={14} stroke-width={2} aria-hidden="true" />{line}</li>
      {/each}
    </ul>
    <StickyActions align="stretch">
      <Button variant="ghost" tone="neutral" disabled={status === 'working'} onclick={ondeny}>{t().consentScreen.deny}</Button>
      <Button loading={status === 'working'} onclick={onallow}>{t().consentScreen.allow}</Button>
    </StickyActions>
  {/if}
</section>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-consent) {
    display: grid;
    gap: var(--ca-space-4);
    inline-size: 100%;
    max-inline-size: var(--ca-consent-max-width, 32rem);
    margin-inline: auto;
    color: var(--ca-text-primary);
  }
  :global(.ca-consent__title) {
    margin: 0;
    text-align: center;
    font-size: var(--ca-font-size-h5);
    font-weight: var(--ca-font-weight-semibold);
  }
  :global(.ca-consent__heading) {
    margin: 0;
    font-size: var(--ca-font-size-body2);
    font-weight: var(--ca-font-weight-semibold);
    color: var(--ca-text-secondary);
  }
  :global(.ca-consent__promises) {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--ca-space-1);
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
  }
  :global(.ca-consent__promises > li) { display: flex; gap: var(--ca-space-2); align-items: center; }
  :global(.ca-consent__success) {
    display: grid;
    justify-items: center;
    gap: var(--ca-space-3);
    padding-block: var(--ca-space-6);
    text-align: center;
  }
  :global(.ca-consent__success > p) { margin: 0; }
  :global(.ca-consent__check) {
    display: grid;
    place-items: center;
    inline-size: var(--ca-space-12);
    block-size: var(--ca-space-12);
    border-radius: var(--ca-radius-pill);
    background: var(--ca-semantic-success);
    color: var(--ca-semantic-success-contrast);
    animation: ca-consent-pop var(--ca-enter-base) var(--ca-ease-spring) both;
  }
  @keyframes ca-consent-pop { from { scale: 0.4; opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    :global(.ca-consent__check) { animation: none; }
  }
  @media (forced-colors: active) {
    :global(.ca-consent__check) { border: var(--ca-border-width-strong) solid CanvasText; background: Canvas; color: CanvasText; }
  }
}
</style>
