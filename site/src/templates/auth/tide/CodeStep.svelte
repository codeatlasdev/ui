<script lang="ts">
  import { Button, PinInput, Stack, toast } from '@codeatlasdev/ui';

  interface Props {
    email: string;
    action: string;
    onverified: () => void;
    onback: () => void;
  }
  let { email, action, onverified, onback }: Props = $props();

  let code = $state('');
  let error = $state('');
  let loading = $state(false);

  function verify(e?: Event) {
    e?.preventDefault();
    if (loading) return;
    if (code.length < 6) {
      error = 'Type all six digits.';
      return;
    }
    error = '';
    loading = true;
    setTimeout(() => {
      loading = false;
      if (code === '000000') {
        error = "That code doesn't match. Check the latest email from Tide.";
        code = '';
      } else onverified();
    }, 700);
  }
</script>

<form onsubmit={verify} novalidate>
  <Stack gap="4">
    <PinInput label="6-digit code sent to {email}" bind:value={code} error={error || undefined}
      description="It works for 10 minutes. In this demo any code works, except 000000."
      oncomplete={() => verify()} />
    <Button type="submit" size="lg" fullWidth {loading}>{action}</Button>
    <Stack gap="1">
      <Button variant="ghost" fullWidth onclick={() => toast.success(`New code sent to ${email}`)}>Send a new code</Button>
      <Button variant="ghost" tone="neutral" fullWidth onclick={onback}>Use another email</Button>
    </Stack>
  </Stack>
</form>
