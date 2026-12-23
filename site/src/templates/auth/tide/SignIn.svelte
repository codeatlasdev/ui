<script lang="ts">
  import { AuthCard, AuthLayout, Button, Stack, Toaster } from '@codeatlasdev/ui';
  import { formatCurrency } from '@codeatlasdev/ui/utils/format';
  import { Fingerprint, ShieldCheck } from '@lucide/svelte';
  import Brand from './Brand.svelte';
  import CodeStep from './CodeStep.svelte';
  import { BALANCE } from './data';
  import EmailStep from './EmailStep.svelte';
  import GlancePanel from './GlancePanel.svelte';
  import PasswordLogin from './PasswordLogin.svelte';
  import PhoneGlance from './PhoneGlance.svelte';
  import TrustNote from './TrustNote.svelte';

  type Step = 'start' | 'code' | 'password' | 'done';
  let step = $state<Step>('start');
  let email = $state('');
  let waiting = $state(false);

  function passkey() {
    waiting = true;
    setTimeout(() => {
      waiting = false;
      step = 'done';
    }, 1100);
  }

  const heading = $derived(
    {
      start: ['Sign in to Tide', 'Your face or fingerprint is enough.'],
      code: ['Check your email', 'Type the code and you are in.'],
      password: ['Sign in with a password', 'Slower than a passkey, and it still works.'],
      done: ['Welcome back, Maya', `You have ${formatCurrency(BALANCE)} in your account.`],
    }[step],
  );
</script>

<div class="tide">
  <AuthLayout panelTone="flat" logoHref="/templates/auth/sign-in/">
    {#snippet brand()}<Brand />{/snippet}
    {#snippet panel()}<GlancePanel />{/snippet}

    <AuthCard title={heading[0]} subtitle={heading[1]}>
      {#if step === 'start'}
        <Stack gap="4">
          <Button size="lg" fullWidth loading={waiting} onclick={passkey}>
            {#snippet leading()}<Fingerprint size={20} />{/snippet}
            {waiting ? 'Waiting for your passkey' : 'Use your passkey'}
          </Button>
          <div class="auth-or"><span>or</span></div>
          <EmailStep bind:email action="Email me a code" variant="outlined" onsent={() => (step = 'code')} />
          <Button variant="ghost" tone="neutral" fullWidth onclick={() => (step = 'password')}>Use a password instead</Button>
        </Stack>
      {:else if step === 'code'}
        <CodeStep {email} action="Sign in" onverified={() => (step = 'done')} onback={() => (step = 'start')} />
      {:else if step === 'password'}
        <Stack gap="2">
          <PasswordLogin bind:email onsignedin={() => (step = 'done')} />
          <Button variant="ghost" tone="neutral" fullWidth onclick={() => (step = 'start')}>Use a passkey or a code</Button>
        </Stack>
      {:else}
        <Stack gap="3">
          <p class="tide-done" role="status">Signed in. This demo has no account pages beyond this point.</p>
          <Button size="lg" variant="outlined" fullWidth onclick={() => ((step = 'start'), (email = ''))}>Sign out</Button>
        </Stack>
      {/if}
      {#if step !== 'done'}
        <TrustNote icon={ShieldCheck} text="You are on a device you trusted on 3 December. Tide never asks for your code by phone." />
      {/if}
      {#if step === 'start'}<PhoneGlance />{/if}
    </AuthCard>
  </AuthLayout>
</div>
<Toaster position="top-center" />

<style>
  .tide {
    --ca-auth-panel-bg: color-mix(in oklab, var(--ca-brand-main) 11%, var(--ca-surface-sunken));
    --ca-auth-panel-width: 46%;
    display: contents;
  }
  .tide-done { margin: 0; color: var(--ca-text-secondary); }
</style>
