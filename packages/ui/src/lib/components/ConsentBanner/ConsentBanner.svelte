<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import { onMount, untrack } from 'svelte';
  import type { Consent, ConsentChoices } from '../../analytics/consent.js';
  import { consentBanner } from '../../i18n/groups/consentBanner.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { fixedBar } from '../../stores/bar-insets.svelte.js';
  import { announce } from '../../utils/announce.js';
  import Button from '../Button/Button.svelte';
  import Checkbox from '../Checkbox/Checkbox.svelte';
  import { consentFocus } from './consent-focus.js';
  import './consent-banner.css';

  type View = 'closed' | 'choices' | 'categories';

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'aria-labelledby'> {
    /** The visitor's consent, from `createConsent()` in `@codeatlasdev/ui/analytics`. The banner shows while it is undecided. */
    consent: Consent;
    /** Link to the privacy policy, shown inside the banner. */
    privacyHref?: string;
    /**
     * What shows. Bind it for a "cookie preferences" link: `'categories'` opens the checkboxes on the saved
     * choice and moves focus in; the consent changes only when the visitor saves.
     */
    view?: View;
    class?: string;
  }

  let { consent, privacyHref, view = $bindable('closed'), class: className = '', ...rest }: Props = $props();

  const t = useMessages(consentBanner);

  // Nothing until mounted: the server cannot know the stored choice, so a returning visitor never sees a flash.
  let mounted = $state(false);
  let decided = $state(false);
  let draft = $state<ConsentChoices>({ analytics: false, marketing: false });
  let section = $state<HTMLElement>();
  const focus = consentFocus(() => section);
  // The view the banner set itself: a different one comes from the app.
  let own: View = 'closed';

  onMount(() => {
    const sync = () => {
      decided = consent.decided;
      if (!decided && view === 'closed') own = view = 'choices';
    };
    sync();
    mounted = true;
    return consent.subscribe(() => {
      sync();
      if (decided && view !== 'closed') show('closed');
    });
  });

  $effect.pre(() => {
    if (view === 'categories') draft = { ...consent.choices };
  });

  $effect(() => {
    const next = view;
    if (mounted) untrack(() => next !== own && show(next));
  });

  function show(next: View) {
    own = view = next;
    if (next === 'closed') focus.leave();
    else focus.enter();
  }

  function decide(choose: () => void) {
    choose();
    announce(t().consentBanner.saved);
  }

  function onkeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    rest.onkeydown?.(e);
    if (e.key === 'Escape' && decided && !e.defaultPrevented) show('closed');
  }

  const categories = [
    { id: 'analytics', label: 'analytics', hint: 'analyticsHint' },
    { id: 'marketing', label: 'marketing', hint: 'marketingHint' },
  ] as const;
</script>

{#if mounted && view !== 'closed'}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <section {...rest} bind:this={section} tabindex="-1" {onkeydown} {@attach fixedBar('bottom', { reserve: false })} class="ca-consent {className}" aria-labelledby="ca-consent-title" aria-describedby="ca-consent-text{rest['aria-describedby'] ? ' ' + rest['aria-describedby'] : ''}">
    <p class="ca-consent__title" id="ca-consent-title">{t().consentBanner.title}</p>
    <p class="ca-consent__text" id="ca-consent-text">
      {t().consentBanner.description}
      {#if privacyHref}<a class="ca-consent__link" href={linkUrl(privacyHref, 'ConsentBanner')}>{t().consentBanner.policy}</a>{/if}
    </p>

    <!-- A visitor who already chose can leave without changing anything. -->
    {#snippet close()}
      {#if decided}<Button size="sm" variant="ghost" onclick={() => show('closed')}>{t().consentBanner.close}</Button>{/if}
    {/snippet}

    {#if view === 'categories'}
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
        <Button size="sm" variant="ghost" onclick={() => show('choices')}>{t().consentBanner.back}</Button>
        {@render close()}
        <Button size="sm" variant="outlined" onclick={() => decide(() => consent.save({ ...draft }))}>
          {t().consentBanner.save}
        </Button>
      </div>
    {:else}
      <!-- Reject sits next to Accept with the same look: refusing is as easy as accepting. -->
      <div class="ca-consent__actions" data-choice>
        <Button size="sm" variant="outlined" onclick={() => decide(() => consent.reject())}>
          {t().consentBanner.rejectAll}
        </Button>
        <Button size="sm" variant="outlined" onclick={() => decide(() => consent.accept())}>
          {t().consentBanner.acceptAll}
        </Button>
        <Button size="sm" variant="ghost" onclick={() => show('categories')}>{t().consentBanner.customize}</Button>
        {@render close()}
      </div>
    {/if}
  </section>
{/if}
