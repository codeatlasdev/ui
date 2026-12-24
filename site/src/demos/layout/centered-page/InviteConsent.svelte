<script lang="ts">
  import { AuthCard, Button, CenteredPage, SegmentedControl, Stack } from '@codeatlasdev/ui';

  let open = $state(false);
  let kind = $state<'invite' | 'consent'>('invite');
</script>

{#snippet page()}
  <CenteredPage maxWidth="sm" mainId={null}>
    {#snippet brand()}<strong>Acme</strong>{/snippet}

    {#if kind === 'invite'}
      <AuthCard title="Join Acme" subtitle="Ana invited you to the Design workspace.">
        <Stack gap="3">
          <Button fullWidth>Accept invite</Button>
          <Button variant="outlined" fullWidth onclick={() => (open = !open)}>{open ? 'Close' : 'Open invite page'}</Button>
        </Stack>
      </AuthCard>
    {:else}
      <AuthCard title="Allow Notes to sign in?" subtitle="Notes will read your name and email. It cannot change your account.">
        <Stack gap="3">
          <Button fullWidth>Allow</Button>
          <Button variant="outlined" fullWidth onclick={() => (open = !open)}>{open ? 'Deny' : 'Open consent page'}</Button>
        </Stack>
      </AuthCard>
    {/if}

    <SegmentedControl
      aria-label="Page"
      bind:value={kind}
      items={[
        { value: 'invite', label: 'Invite' },
        { value: 'consent', label: 'Consent' },
      ]}
    />
  </CenteredPage>
{/snippet}

<div class="window">{@render page()}</div>

{#if open}
  <div class="overlay">{@render page()}</div>
{/if}

<style>
  /* The page in a box: what fills the viewport in an app fills this. */
  .window { --ca-vh: 30rem; --ca-vh-min: 30rem; inline-size: 100%; block-size: 30rem; overflow: auto; }
  .overlay {
    position: fixed;
    inset: 0;
    z-index: var(--ca-z-modal);
    overflow: auto;
    background: var(--ca-surface-base);
  }
</style>
