<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { onMount } from 'svelte';
  import type { Consent, ConsentChoices } from '../../analytics/consent.js';
  import { consentBanner } from '../../i18n/groups/consentBanner.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { fixedBar } from '../../stores/bar-insets.svelte.js';
  import { announce } from '../../utils/announce.js';
  import Button from '../Button/Button.svelte';
  import Checkbox from '../Checkbox/Checkbox.svelte';

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-labelledby'> {
    /** The visitor's consent, from `createConsent()` in `@codeatlasdev/ui/analytics`. The banner shows while it is undecided. */
    consent: Consent;
    /** Link to the privacy policy, shown inside the banner. */
    privacyHref?: string;
    class?: string;
  }

  let { consent, privacyHref, class: className = '', ...rest }: Props = $props();

  const t = useMessages(consentBanner);

  // Hidden until mounted: the server cannot know the stored choice, so nothing is rendered there and a
  // returning visitor never sees the banner flash.
  let open = $state(false);
  let customizing = $state(false);
  let draft = $state<ConsentChoices>({ analytics: false, marketing: false });

  onMount(() => {
    const sync = () => {
      open = !consent.decided;
      if (!open) customizing = false;
    };
    sync();
    return consent.subscribe(sync);
  });

  function decide(choose: () => void) {
    choose();
    announce(t().consentBanner.saved);
  }

  function customize() {
    draft = { ...consent.choices };
    customizing = true;
  }

  const categories = [
    { id: 'analytics', label: 'analytics', hint: 'analyticsHint' },
    { id: 'marketing', label: 'marketing', hint: 'marketingHint' },
  ] as const;
</script>

{#if open}
  <section {...rest} {@attach fixedBar('bottom', { reserve: false })} class="ca-consent {className}" aria-labelledby="ca-consent-title" aria-describedby="ca-consent-text{rest['aria-describedby'] ? ' ' + rest['aria-describedby'] : ''}">
    <p class="ca-consent__title" id="ca-consent-title">{t().consentBanner.title}</p>
    <p class="ca-consent__text" id="ca-consent-text">
      {t().consentBanner.description}
      {#if privacyHref}<a class="ca-consent__link" href={privacyHref}>{t().consentBanner.policy}</a>{/if}
    </p>

    {#if customizing}
      <fieldset class="ca-consent__options">
        <legend class="ca-sr-only">{t().consentBanner.customize}</legend>
        <div class="ca-consent__option">
          <Checkbox checked disabled label={t().consentBanner.necessary} />
          <p class="ca-consent__hint">{t().consentBanner.necessaryHint}</p>
        </div>
        {#each categories as c (c.id)}
          <div class="ca-consent__option">
            <Checkbox bind:checked={draft[c.id]} label={t().consentBanner[c.label]} />
            <p class="ca-consent__hint">{t().consentBanner[c.hint]}</p>
          </div>
        {/each}
      </fieldset>
      <div class="ca-consent__actions">
        <Button size="sm" variant="ghost" onclick={() => (customizing = false)}>{t().consentBanner.back}</Button>
        <Button size="sm" variant="outlined" onclick={() => decide(() => consent.save({ ...draft }))}>
          {t().consentBanner.save}
        </Button>
      </div>
    {:else}
      <!-- Reject sits next to Accept with the same look: refusing is as easy as accepting. -->
      <div class="ca-consent__actions">
        <Button size="sm" variant="ghost" onclick={customize}>{t().consentBanner.customize}</Button>
        <Button size="sm" variant="outlined" onclick={() => decide(() => consent.reject())}>
          {t().consentBanner.rejectAll}
        </Button>
        <Button size="sm" variant="outlined" onclick={() => decide(() => consent.accept())}>
          {t().consentBanner.acceptAll}
        </Button>
      </div>
    {/if}
  </section>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-consent {
      position: fixed;
      inset-inline: var(--ca-space-3);
      inset-block-end: max(var(--ca-space-3), var(--ca-safe-bottom));
      z-index: var(--ca-z-snackbar);
      margin-inline: auto;
      max-width: calc(var(--ca-space-8) * 9);
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      padding: var(--ca-space-4);
      border-radius: var(--ca-radius-md);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      background: var(--ca-surface-raised);
      color: var(--ca-text-primary);
      box-shadow: var(--ca-shadow-md);
    }

    .ca-consent__title {
      margin: 0;
      font-size: var(--ca-font-size-body1);
      font-weight: var(--ca-font-weight-semibold);
    }

    .ca-consent__text,
    .ca-consent__hint {
      margin: 0;
      font-size: var(--ca-font-size-body2);
      color: var(--ca-text-secondary);
      line-height: var(--ca-line-height-relaxed);
    }

    .ca-consent__link {
      color: var(--ca-brand-main);
      text-underline-offset: var(--ca-space-0-5);
    }

    .ca-consent__options {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-2);
      margin: 0;
      padding: 0;
      border: none;
    }

    .ca-consent__option {
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-0-5);
    }

    .ca-consent__option .ca-consent__hint {
      padding-inline-start: var(--ca-space-6);
    }

    .ca-consent__actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: var(--ca-space-2);
      margin-top: var(--ca-space-1);
    }
}
</style>
