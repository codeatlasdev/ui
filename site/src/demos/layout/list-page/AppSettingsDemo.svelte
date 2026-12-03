<script lang="ts">
  import { AppSettings, Button, FormSection, Switch, TextField } from '@codeatlasdev/ui';
  import { Settings, Shield } from '@lucide/svelte';

  const TABS = [
    { value: 'general', label: 'General', icon: Settings },
    { value: 'security', label: 'Security', icon: Shield },
  ];
  let wsName = $state('My Workspace');
</script>

<div class="frame">
  <AppSettings title="Settings" tabs={TABS}>
    {#snippet actions()}
      <Button variant="filled" size="sm">Save</Button>
    {/snippet}
    {#snippet children(tab)}
      {#if tab === 'general'}
        <FormSection title="Workspace">
          <TextField label="Name" bind:value={wsName} />
          <TextField label="Slug" value="my-workspace" />
        </FormSection>
      {:else if tab === 'security'}
        <FormSection title="Authentication" layout="list">
          <Switch label="Two-factor authentication" />
          <Switch label="Single sign-on (SSO)" />
        </FormSection>
      {/if}
    {/snippet}
  </AppSettings>
</div>

<style>
  .frame {
    --frame-height: 380px;
    width: 100%;
    height: var(--frame-height);
    border-radius: var(--ca-radius-lg);
    box-shadow: inset 0 0 0 1px var(--ca-outline-subtle);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
</style>
