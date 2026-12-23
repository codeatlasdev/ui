<script lang="ts">
  import { Button, Stack, TextField } from '@codeatlasdev/ui';

  let { email = $bindable(), onsignedin }: { email: string; onsignedin: () => void } = $props();

  let password = $state('');
  let errors = $state<{ email?: string; password?: string }>({});
  let loading = $state(false);

  function submit(e: Event) {
    e.preventDefault();
    errors = {
      email: /^\S+@\S+\.\S+$/.test(email) ? undefined : 'Type the email on your Tide account.',
      password: password ? undefined : 'Type your password.',
    };
    if (errors.email || errors.password) return;
    loading = true;
    setTimeout(() => {
      loading = false;
      onsignedin();
    }, 700);
  }
</script>

<form onsubmit={submit} novalidate>
  <Stack gap="3">
    <TextField label="Email" type="email" bind:value={email} error={errors.email} autocomplete="username"
      oninput={() => (errors.email = undefined)} />
    <TextField label="Password" type="password" revealable bind:value={password} error={errors.password}
      autocomplete="current-password" oninput={() => (errors.password = undefined)}>
      {#snippet below()}
        <a class="auth-link tide-forgot" href="/templates/auth/forgot-password/">Forgot password?</a>
      {/snippet}
    </TextField>
    <Button type="submit" size="lg" fullWidth {loading}>Sign in</Button>
  </Stack>
</form>

<style>
  .tide-forgot { display: inline-flex; align-items: center; min-height: var(--ca-control-height); font-size: var(--ca-font-size-body2); }
</style>
