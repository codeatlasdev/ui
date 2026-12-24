<script lang="ts">
  import { AuthCard, AuthLayout, Button, CopyButton, Stack, Toaster } from '@codeatlasdev/ui';
  import type { Draft } from './data';
  import Mark from './Mark.svelte';
  import PublicPage from './PublicPage.svelte';
  import SignUpForm from './SignUpForm.svelte';
  import PreviewStrip from './PreviewStrip.svelte';

  let draft = $state<Draft>({ name: '', address: '', trade: 'illustrator', accent: '2' });
  let published = $state(false);
</script>

<div class="folio">
  <AuthLayout panelSide="right" panelBleed panelTone="none">
    {#snippet header()}
      <a class="folio-brand" href="/templates/auth/sign-up/"><Mark />Folio</a>
      <span class="folio-price">Free for one page</span>
    {/snippet}

    {#snippet panel()}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="folio-stage" role="region" aria-label="Your page, as visitors will see it" tabindex="0"><PublicPage {draft} /></div>
    {/snippet}

    {#if published}
      <AuthCard title="Your page is live" subtitle="Send the address to a client. Add your own work next.">
        <Stack gap="4">
          <div class="folio-live">
            <span>folio.site/{draft.address}</span>
            <CopyButton value="https://folio.site/{draft.address}" label="Copy" toast="Address copied" />
          </div>
          <PreviewStrip {draft} />
          <Button variant="ghost" size="lg" fullWidth onclick={() => (published = false)}>Change the details</Button>
        </Stack>
      </AuthCard>
    {:else}
      <AuthCard title="Your own page, on one address" subtitle="For freelancers: your work, your prices and a way to write to you.">
        <SignUpForm bind:draft onpublished={() => (published = true)} />
      </AuthCard>
    {/if}
  </AuthLayout>
</div>
<Toaster position="top-center" />

<style>
  .folio { --ca-auth-panel-width: 50%; display: contents; }
  .folio-brand {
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
  .folio-price { font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  .folio-stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    overflow-y: auto;
    padding: var(--ca-space-8);
    background: color-mix(in oklab, var(--ca-brand-main) 9%, var(--ca-surface-sunken));
  }
  .folio-stage :global(.folio-page) { margin-block: auto; flex: none; }
  .folio-live {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-3);
    padding: var(--ca-space-3) var(--ca-space-4);
    border-radius: var(--ca-radius-lg);
    background: var(--ca-surface-sunken);
    font-family: var(--ca-font-mono);
    color: var(--ca-text-primary);
    overflow-wrap: anywhere;
  }
</style>
