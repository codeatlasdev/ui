<script lang="ts">
  import {
    Button, Card, Checkbox, Divider, DropdownMenu, DropdownMenuItem, DropdownMenuSeparator, FormSection,
    Heading, RadioGroup, SegmentedControl, Select, SettingItem, Slider, Switch, TextField,
  } from '@codeatlasdev/ui';
  import { AlertTriangle, Copy, Pencil, Save, Trash } from '@lucide/svelte';

  let name = $state('CodeAtlas Inc.');
  let slug = $state('codeatlas');
  let timezone = $state('america-sao-paulo');
  let theme = $state('system');
  let density = $state(60);
  let digest = $state(true);
  let alerts = $state(true);
  let mfa = $state(false);
  let invite = $state('ana@acme');
  let guests = $state(true);
  let visibility = $state('team');
  // Open from the start, so the theme is seen on a floating surface too.
  let menu = $state(true);

  // A menu that is open takes focus; on a preview it must stay with whoever chose this screen.
  function noFocusOnOpen(node: HTMLElement) {
    node.inert = true;
    // Two frames: the menu asks for focus in its first one.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => (node.inert = false));
    });
    return () => cancelAnimationFrame(frame);
  }

  const visibilities = [
    { value: 'team', label: 'Team only' },
    { value: 'anyone', label: 'Anyone with the link' },
  ];

  const zones = [
    { value: 'america-sao-paulo', label: 'America/Sao_Paulo (UTC-3)' },
    { value: 'america-new-york', label: 'America/New_York (UTC-4)' },
    { value: 'europe-london', label: 'Europe/London (UTC+1)' },
  ];
  const themes = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ];
</script>

<section class="ts-settings" aria-label="Settings preview">
  <header class="ts-settings__head">
    <div>
      <Heading level={2} size="h3">Settings</Heading>
      <p class="ts-settings__lead">Manage your workspace configuration.</p>
    </div>
    <div class="ts-settings__actions">
      <Button variant="ghost" size="sm">Cancel</Button>
      <Button variant="outlined" size="sm" disabled>Publish</Button>
      <Button size="sm">
        {#snippet leading()}<Save size={14} />{/snippet}
        Save changes
      </Button>
    </div>
  </header>

  <div class="ts-settings__menu" {@attach noFocusOnOpen}>
    <DropdownMenu inline bind:open={menu} side="bottom" align="start">
      {#snippet trigger()}Workspace actions{/snippet}
      <DropdownMenuItem>
        {#snippet icon()}<Pencil size={16} />{/snippet}
        Rename
      </DropdownMenuItem>
      <DropdownMenuItem>
        {#snippet icon()}<Copy size={16} />{/snippet}
        Duplicate
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive">
        {#snippet icon()}<Trash size={16} />{/snippet}
        Delete
      </DropdownMenuItem>
    </DropdownMenu>
  </div>

  <FormSection title="Workspace" headingLevel={3} description="Basic information about your workspace.">
    <TextField label="Workspace name" bind:value={name} />
    <TextField label="URL slug" bind:value={slug} description="app.codeatlas.dev/{slug}" />
    <Select label="Timezone" bind:value={timezone} options={zones} />
    <TextField label="Invite by email" type="email" bind:value={invite} error={invite.includes('.') ? undefined : 'Enter a full address, like ana@acme.com.'} />
    <TextField label="Plan" value="Team, billed monthly" disabled />
  </FormSection>

  <FormSection title="Appearance" headingLevel={3} description="How the workspace looks for you." layout="stack">
    <SegmentedControl bind:value={theme} items={themes} aria-label="Color theme" />
    <RadioGroup bind:value={visibility} items={visibilities} aria-label="Who can see the workspace" />
    <Checkbox bind:checked={guests} label="Let guests comment" />
    <Slider bind:value={density} min={0} max={100} step={10} label="Interface density" />
  </FormSection>

  <FormSection title="Notifications" headingLevel={3} layout="list">
    <SettingItem label="Weekly digest" description="A summary of key metrics every Monday.">
      <Switch bind:checked={digest} />
    </SettingItem>
    <Divider />
    <SettingItem label="Performance alerts" description="CPU, memory and disk warnings.">
      <Switch bind:checked={alerts} />
    </SettingItem>
    <Divider />
    <SettingItem label="Two-factor authentication" description="Require 2FA for every member.">
      <Switch bind:checked={mfa} />
    </SettingItem>
  </FormSection>

  <Card tone="error" variant="outlined" title="Danger zone" headingLevel={3}>
    <SettingItem
      label="Delete workspace"
      description="Permanently delete this workspace and all of its data."
    >
      <Button variant="destructive" size="sm">
        {#snippet leading()}<AlertTriangle size={14} />{/snippet}
        Delete
      </Button>
    </SettingItem>
  </Card>
</section>

<style>
  .ts-settings {
    display: grid;
    gap: var(--ca-space-5);
    padding: var(--ca-space-4);
    min-width: 0;
    max-width: 48rem;
    margin-inline: auto;
  }
  .ts-settings__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ca-space-3);
    flex-wrap: wrap;
  }
  .ts-settings__actions { display: flex; flex-wrap: wrap; gap: var(--ca-space-2); }
  /* Room for the open menu, so it covers nothing. */
  .ts-settings__menu { position: relative; --ca-settings-menu-room: 12rem; min-block-size: var(--ca-settings-menu-room); }
  .ts-settings__lead { margin: var(--ca-space-1) 0 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
