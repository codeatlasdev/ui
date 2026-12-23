<script lang="ts">
  import { AuthCard, AuthLayout, Button, Stack, TextField } from '@codeatlasdev/ui';
  import { onMount } from 'svelte';
  import Logo from '~/components/Logo.svelte';
  import { DEMO_EMAIL, DEMO_PASSWORD, getUser, login } from '../_shared/auth';
  import Mark from '../torra/Mark.svelte';
  import RoasteryDay from './RoasteryDay.svelte';

  const DASHBOARD = '/templates/admin/dashboard/';

  let email = $state('');
  let password = $state('');
  let error = $state('');
  let loading = $state(false);

  onMount(() => {
    if (getUser()) location.replace(DASHBOARD);
  });

  function signIn() {
    error = '';
    loading = true;
    setTimeout(() => {
      if (login(email, password)) location.assign(DASHBOARD);
      else {
        error = 'That email and password do not match. Use the demo account below.';
        loading = false;
      }
    }, 600);
  }

  function submit(e: Event) {
    e.preventDefault();
    signIn();
  }

  function useDemo() {
    email = DEMO_EMAIL;
    password = DEMO_PASSWORD;
    signIn();
  }
</script>

<div class="torra-auth">
  <AuthLayout panelBleed logoHref="/templates/">
    {#snippet brand()}
      <span class="torra-auth__brand"><Mark size={36} />Torra</span>
    {/snippet}
    {#snippet panel()}<RoasteryDay />{/snippet}

    <AuthCard title="Sign in to the roastery" subtitle="Orders, cafes and the roast plan for the back office.">
      <form onsubmit={submit} novalidate>
        <Stack gap="3.5">
          <TextField label="Email" type="email" bind:value={email} autocomplete="username" />
          <TextField label="Password" type="password" revealable bind:value={password} autocomplete="current-password" />
          {#if error}<p class="auth-error" role="alert">{error}</p>{/if}
          <Button type="submit" fullWidth {loading}>Sign in</Button>
        </Stack>
      </form>

      <section class="torra-auth__note" aria-labelledby="demo-title">
        <h2 id="demo-title">Demo account: Ana Lima, head roaster</h2>
        <dl>
          <dt>Email</dt><dd>{DEMO_EMAIL}</dd>
          <dt>Password</dt><dd>{DEMO_PASSWORD}</dd>
        </dl>
        <Button variant="outlined" fullWidth disabled={loading} onclick={useDemo}>Fill it in and sign in</Button>
      </section>
      {#snippet footer()}
        <a class="torra-auth__made" href="/templates/"><Logo />Made with CodeAtlas UI</a>
      {/snippet}
    </AuthCard>
  </AuthLayout>
</div>

<style>
  .torra-auth { display: contents; }
  .torra-auth__brand { display: inline-flex; align-items: center; gap: var(--ca-space-2-5); font-family: var(--ca-font-display); font-size: var(--ca-font-size-h3); font-weight: var(--ca-font-weight-heading); color: var(--ca-text-primary); }
  .torra-auth__note { display: flex; flex-direction: column; gap: var(--ca-space-3); padding: var(--ca-space-4); border-radius: var(--ca-radius-lg); background: var(--ca-surface-sunken); }
  .torra-auth__note h2 { margin: 0; font-size: var(--ca-font-size-body1); color: var(--ca-text-primary); }
  dl { display: grid; grid-template-columns: auto 1fr; gap: var(--ca-space-1) var(--ca-space-4); margin: 0; font-size: var(--ca-font-size-body2); }
  dt { color: var(--ca-text-secondary); }
  dd { margin: 0; font-family: var(--ca-font-mono); color: var(--ca-text-primary); overflow-wrap: anywhere; }
  .torra-auth__made { display: inline-flex; align-items: center; gap: var(--ca-space-2); min-height: var(--ca-control-height); font-weight: var(--ca-font-weight-regular); }
  .torra-auth .torra-auth__made { color: var(--ca-text-secondary); }
</style>
