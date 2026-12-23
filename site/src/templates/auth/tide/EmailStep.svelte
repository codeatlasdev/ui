<script lang="ts">
  import { Button, Stack, TextField } from '@codeatlasdev/ui';

  interface Props {
    email: string;
    action: string;
    variant?: 'filled' | 'outlined';
    onsent: () => void;
  }
  let { email = $bindable(), action, variant = 'filled', onsent }: Props = $props();

  let error = $state('');
  let loading = $state(false);

  function send(e: Event) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      error = 'Type the email on your Tide account, like maya@example.com.';
      return;
    }
    error = '';
    loading = true;
    setTimeout(() => {
      loading = false;
      onsent();
    }, 600);
  }
</script>

<form onsubmit={send} novalidate>
  <Stack gap="3">
    <TextField label="Email" type="email" size="lg" bind:value={email} error={error || undefined} oninput={() => (error = '')}
      autocomplete="email webauthn" placeholder="maya@example.com" />
    <Button type="submit" size="lg" {variant} fullWidth {loading}>{action}</Button>
  </Stack>
</form>
