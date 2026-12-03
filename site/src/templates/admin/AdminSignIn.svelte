<script lang="ts">
  import { AuthLayout, AuthCard, TextField, Button, Stack } from '@codeatlasdev/ui';
  import { onMount } from 'svelte';
  import { DEMO_EMAIL, DEMO_PASSWORD, getUser, login } from '../_shared/auth';

  const DASHBOARD = '/templates/admin/dashboard/';

  let email    = $state(DEMO_EMAIL);
  let password = $state('');
  let error    = $state('');
  let loading  = $state(false);

  onMount(() => {
    if (getUser()) location.replace(DASHBOARD);
  });

  function submit(e: Event) {
    e.preventDefault();
    error = '';
    loading = true;
    setTimeout(() => {
      if (login(email, password)) location.assign(DASHBOARD);
      else {
        error = 'Invalid email or password.';
        loading = false;
      }
    }, 600);
  }
</script>

<AuthLayout logoMark="CA" logoName="CodeAtlas UI" logoHref="/templates/">
  {#snippet panel()}
    <div class="panel-copy">
      <h2 class="panel-copy__title">One theme,<br />every surface</h2>
      <p class="panel-copy__sub">Built for Svelte 5. Every surface, token, and component aligned to one cohesive system.</p>
    </div>
    <div class="panel-hint">
      <p class="panel-hint__label">Demo credentials</p>
      <code class="panel-hint__code">{DEMO_EMAIL}</code>
      <code class="panel-hint__code">{DEMO_PASSWORD}</code>
    </div>
  {/snippet}

  <AuthCard title="Welcome back" subtitle="Sign in to the admin demo">
    <form onsubmit={submit}>
      <Stack gap="3.5">
        <TextField label="Email" type="email" bind:value={email} autocomplete="email" />
        <TextField label="Password" type="password" revealable
          bind:value={password} placeholder={DEMO_PASSWORD} autocomplete="current-password" />
        {#if error}<p class="auth-error" role="alert">{error}</p>{/if}
        <Button type="submit" variant="filled" fullWidth disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </Button>
      </Stack>
    </form>
    {#snippet footer()}
      <a href="/templates/" class="auth-link auth-link--muted">← Back to templates</a>
    {/snippet}
  </AuthCard>
</AuthLayout>

<style>
  .panel-copy__title {
    --panel-copy-title-font-size: clamp(22px, 3vw, 30px);
    font-size: var(--panel-copy-title-font-size);
    font-weight: 800;
    line-height: var(--ca-line-height-tight);
    letter-spacing: -0.02em;
    margin: 0 0 var(--ca-space-2-5);
    color: var(--panel-text-primary);
  }
  .panel-copy__sub {
    font-size: var(--ca-font-size-body1);
    line-height: var(--ca-line-height-prose);
    color: var(--panel-text-secondary);
    margin: 0;
  }
  .panel-hint__label {
    font-size: var(--ca-font-size-micro);
    text-transform: uppercase;
    letter-spacing: .08em;
    color: var(--panel-text-tertiary);
    margin: 0 0 var(--ca-space-2);
  }
  .panel-hint__code {
    display: block;
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-body2);
    color: var(--panel-text-primary);
    background: var(--panel-surface);
    border: 1px solid var(--panel-border);
    padding: var(--ca-space-1) var(--ca-space-2-5);
    border-radius: var(--ca-radius-sm);
    margin-top: var(--ca-space-1);
  }
  .auth-link--muted { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); text-decoration: none; }
  .auth-link--muted:hover { color: var(--ca-brand-text); }
</style>
