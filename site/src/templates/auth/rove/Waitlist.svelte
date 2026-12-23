<script lang="ts">
  import { AuthCard, AuthLayout, Button, RadioGroup, Stack, TextField, Toaster } from '@codeatlasdev/ui';
  import CityMap from './CityMap.svelte';
  import { ALL_BIKES, bikesIn, HOODS, STATIONS } from './data';
  import Mark from './Mark.svelte';
  import Ticket from './Ticket.svelte';

  const items = HOODS.map((h) => ({ value: h.value, label: h.label, description: `${bikesIn(h)} bikes, ${h.opens.slice(0, h.opens.indexOf(' ') + 4)}` }));

  let email = $state('');
  let hoodId = $state('');
  let errors = $state<{ email?: string; hood?: string }>({});
  let loading = $state(false);
  let joined = $state(false);
  const hood = $derived(HOODS.find((h) => h.value === hoodId));

  function submit(e: SubmitEvent) {
    e.preventDefault();
    errors = {
      email: /^\S+@\S+\.\S+$/.test(email) ? undefined : 'Type an email like sam@example.com.',
      hood: hoodId ? undefined : 'Pick the neighbourhood you ride from.',
    };
    if (errors.email || errors.hood) return;
    loading = true;
    setTimeout(() => {
      loading = false;
      joined = true;
    }, 800);
  }
</script>

<div class="rove">
  <AuthLayout panelSide="right" panelBleed align="start">
    {#snippet header()}
      <a class="rove-brand" href="/templates/auth/sign-in-map/"><Mark />Rove</a>
      <span class="rove-first">First opening, 12 January</span>
    {/snippet}

    {#snippet panel()}<CityMap selected={hoodId} />{/snippet}

    <AuthCard variant="plain" title={joined ? "You're on the list" : 'E-bikes come to Aldermere'}
      subtitle={joined ? undefined : `${ALL_BIKES} bikes at ${STATIONS} stations. Neighbourhoods open one at a time.`}>
      <div class="rove-close"><CityMap selected={hoodId} close /></div>
      {#if joined && hood}
        <Ticket {hood} {email} onrejoin={() => (joined = true)} onleave={() => (joined = false)} />
      {:else}
        <form onsubmit={submit} novalidate>
          <Stack gap="4">
            <TextField label="Email" type="email" size="lg" bind:value={email} error={errors.email} autocomplete="email"
              oninput={() => (errors.email = undefined)} />
            <div>
              <p class="rove-legend">Your neighbourhood</p>
              <RadioGroup {items} variant="cards" columns="8rem" bind:value={hoodId} aria-label="Your neighbourhood"
                onchange={() => (errors.hood = undefined)} />
              {#if errors.hood}<p class="auth-error" role="alert">{errors.hood}</p>{/if}
            </div>
            <Button type="submit" size="lg" fullWidth {loading}>Save my place</Button>
            <p class="rove-key">
              <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" /></svg>
              The number at each station on the map is its bikes at launch.
            </p>
          </Stack>
        </form>
      {/if}
    </AuthCard>
  </AuthLayout>
</div>
<Toaster position="top-center" />

<style>
  .rove { --ca-auth-panel-width: 54%; display: contents; }
  .rove-brand {
    display: inline-flex;
    align-items: center;
    gap: var(--ca-space-2);
    min-height: var(--ca-control-height);
    font-family: var(--ca-font-display);
    font-size: var(--ca-font-size-xl);
    font-weight: var(--ca-font-weight-heading);
    color: var(--ca-text-primary);
    text-decoration: none;
  }
  .rove-first { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .rove-legend { margin: 0 0 var(--ca-space-2); font-size: var(--ca-font-size-label); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
  .rove-key { --rove-key-dot: var(--ca-space-4); display: flex; align-items: center; gap: var(--ca-space-2); margin: 0; font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .rove-key svg { width: var(--rove-key-dot); height: var(--rove-key-dot); flex: none; fill: var(--ca-brand-main); }
  .rove-close { --rove-close-h: calc(var(--ca-space-unit) * 48); height: var(--rove-close-h); border-radius: var(--ca-radius-xl); overflow: hidden; }
  @media (min-width: 900px) { .rove-close { display: none; } }
</style>
