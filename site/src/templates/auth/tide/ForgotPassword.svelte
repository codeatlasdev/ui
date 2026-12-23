<script lang="ts">
  import { AuthCard, AuthLayout, Button, Stack, Stepper, Toaster } from '@codeatlasdev/ui';
  import { CircleCheck, ShieldCheck } from '@lucide/svelte';
  import Brand from './Brand.svelte';
  import CodeStep from './CodeStep.svelte';
  import EmailStep from './EmailStep.svelte';
  import NewPassword from './NewPassword.svelte';
  import ScheduledPanel from './ScheduledPanel.svelte';
  import TrustNote from './TrustNote.svelte';

  const STEPS = [{ label: 'Your email' }, { label: 'The code' }, { label: 'New password' }];
  const SIGN_IN = '/templates/auth/sign-in/';

  let step = $state(0);
  let email = $state('');

  const heading = $derived(
    [
      ['Reset your password', 'We email a code to the address on your account.'],
      ['Enter the code', 'It is in your inbox now.'],
      ['Choose a new password', 'You will use it only when a passkey is not around.'],
      ['Password changed', `We signed out your other devices and told ${email}.`],
    ][step],
  );
</script>

<div class="tide">
  <AuthLayout panelTone="flat" logoHref={SIGN_IN}>
    {#snippet brand()}<Brand />{/snippet}
    {#snippet panel()}<ScheduledPanel />{/snippet}

    <AuthCard title={heading[0]} subtitle={heading[1]}>
      {#if step < 3}
        <div class="tide-steps">
          <p>Step {step + 1} of 3</p>
          <Stepper steps={STEPS} current={step} variant="bar" readonly />
        </div>
      {/if}
      {#if step === 0}
        <EmailStep bind:email action="Send the code" onsent={() => (step = 1)} />
      {:else if step === 1}
        <CodeStep {email} action="Check the code" onverified={() => (step = 2)} onback={() => (step = 0)} />
      {:else if step === 2}
        <NewPassword {email} onsaved={() => (step = 3)} />
      {:else}
        <Stack gap="4" align="center">
          <CircleCheck class="tide-ok" size={64} aria-hidden="true" />
          <Button size="lg" href={SIGN_IN} fullWidth>Sign in</Button>
        </Stack>
      {/if}
      {#if step < 2}
        <TrustNote icon={ShieldCheck} text="Tide never asks for this code by phone or message." />
      {/if}
      {#snippet footer()}
        {#if step < 3}<a class="tide-back" href={SIGN_IN}>Back to sign in</a>{/if}
      {/snippet}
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
  .tide-steps { display: flex; flex-direction: column; gap: var(--ca-space-2); font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
  .tide-steps p { margin: 0; font-variant-numeric: tabular-nums; }
  :global(.tide-ok) { color: var(--ca-semantic-success); }
  .tide-back { display: inline-flex; align-items: center; min-height: var(--ca-control-height); }
</style>
