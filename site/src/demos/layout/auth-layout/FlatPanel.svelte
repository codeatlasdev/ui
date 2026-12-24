<script lang="ts">
  import { AuthLayout, AuthCard, Button, SegmentedControl, Stack } from '@codeatlasdev/ui';

  let open = $state(false);
  let tone = $state<'brand' | 'flat'>('flat');
</script>

{#snippet page()}
  <AuthLayout logoName="Acme" panelTone={tone}>
    {#snippet panel()}
      <p class="auth-quote__text">Ship the boring parts in a day.</p>
    {/snippet}

    <AuthCard title="Welcome back" subtitle="Panel tone: {tone}">
      <Stack gap="3">
        <SegmentedControl
          aria-label="Panel tone"
          bind:value={tone}
          items={[
            { value: 'flat', label: 'Flat' },
            { value: 'brand', label: 'Brand' },
          ]}
        />
        <Button variant="outlined" onclick={() => (open = !open)}>{open ? 'Close' : 'Open sign-in page'}</Button>
      </Stack>
    </AuthCard>
  </AuthLayout>
{/snippet}

<div class="window">{@render page()}</div>

{#if open}
  <div class="overlay">{@render page()}</div>
{/if}

<style>
  /* The page in a box: what fills the viewport in an app fills this. */
  .window { --ca-vh: 34rem; --ca-vh-min: 34rem; inline-size: 100%; block-size: 34rem; overflow: auto; }
  .overlay {
    position: fixed;
    inset: 0;
    z-index: var(--ca-z-modal);
    overflow: auto;
    background: var(--ca-surface-base);
  }
</style>
