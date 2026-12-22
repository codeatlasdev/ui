<script lang="ts">
  // Settings shared by the admin and app templates.
  import {
    AppSettings, FormSection, TextField, Select, Switch,
    Button, SettingItem, Divider, Avatar, Flex, Chip, Card, IconTile, SimpleTable,
  } from '@codeatlasdev/ui';
  import {
    AlertTriangle, Bell, Bug, CalendarDays, CreditCard, Gauge, KeyRound, LogIn, Network, Rocket, Save, Settings, Shield, UserPlus, Users,
  } from '@lucide/svelte';
  import { langOpts, members, roleOpts, sessions, tzOpts } from './settings-data';

  // General
  let workspaceName = $state('CodeAtlas Inc.');
  let workspaceSlug = $state('codeatlas');
  let timezone      = $state('america-sao-paulo');
  let language      = $state('en');
  let saving        = $state(false);

  // Notifications
  let emailOnSignup  = $state(true);
  let emailOnPayment = $state(true);
  let emailOnError   = $state(false);
  let pushOnDeploy   = $state(true);
  let pushOnAlert    = $state(true);
  let weeklyDigest   = $state(true);

  // Security
  let mfa        = $state(false);
  let ssoEnabled = $state(false);
  let ipAllow    = $state(false);
  let ipRange    = $state('');

  const TABS = [
    { value: 'general',       label: 'General',       icon: Settings },
    { value: 'notifications', label: 'Notifications', icon: Bell     },
    { value: 'members',       label: 'Members',       icon: Users, badge: members.length },
    { value: 'security',      label: 'Security',      icon: Shield   },
  ];

  function save() { saving = true; setTimeout(() => (saving = false), 900); }
</script>

<AppSettings
  title="Settings"
  description="Manage your workspace configuration."
  tabs={TABS}
>
  {#snippet actions()}
    <Button variant="filled" size="sm" onclick={save} disabled={saving}>
      {#snippet leading()}<Save size={14} />{/snippet}
      {saving ? 'Saving…' : 'Save changes'}
    </Button>
  {/snippet}

  {#snippet children(tab)}
    <!-- ── General ──────────────────────────────────────────────── -->
    {#if tab === 'general'}
      <FormSection title="Workspace" description="Basic information about your workspace.">
        <div class="identity">
          <Avatar alt={workspaceName} shape="rounded" size="lg" />
          <Button variant="outlined" size="sm">Change logo</Button>
        </div>
        <TextField label="Workspace name" bind:value={workspaceName} />
        <TextField
          label="URL slug"
          bind:value={workspaceSlug}
          description="app.codeatlas.dev/{workspaceSlug}"
        />
        <Select label="Timezone" bind:value={timezone} options={tzOpts} />
        <Select label="Language" bind:value={language} options={langOpts} />
      </FormSection>

      <FormSection title="Danger Zone" description="Irreversible actions. Proceed with caution." layout="list">
        <SettingItem
          label="Delete workspace"
          description="Permanently delete this workspace and all its data."
        >
          <Button variant="outlined" size="sm" class="ca-btn-danger">
            {#snippet leading()}<AlertTriangle size={14} />{/snippet}
            Delete
          </Button>
        </SettingItem>
      </FormSection>
    {/if}

    <!-- ── Notifications ────────────────────────────────────────── -->
    {#if tab === 'notifications'}
      <FormSection title="Email" description="Choose which events trigger an email to you." layout="list">
        <SettingItem label="New user signed up" description="Email on every new registration.">
          {#snippet icon()}<IconTile icon={UserPlus} tone="cat-1" size="sm" />{/snippet}
          <Switch bind:checked={emailOnSignup} />
        </SettingItem>
        <Divider />
        <SettingItem label="Payment events" description="Charges, failures, and refunds.">
          {#snippet icon()}<IconTile icon={CreditCard} tone="cat-4" size="sm" />{/snippet}
          <Switch bind:checked={emailOnPayment} />
        </SettingItem>
        <Divider />
        <SettingItem label="System errors" description="Critical errors and downtime alerts.">
          {#snippet icon()}<IconTile icon={Bug} tone="cat-5" size="sm" />{/snippet}
          <Switch bind:checked={emailOnError} />
        </SettingItem>
      </FormSection>

      <FormSection title="Push & In-App" description="Real-time notifications inside the platform." layout="list">
        <SettingItem label="Deployment notifications" description="When a deployment completes or fails.">
          {#snippet icon()}<IconTile icon={Rocket} tone="cat-3" size="sm" />{/snippet}
          <Switch bind:checked={pushOnDeploy} />
        </SettingItem>
        <Divider />
        <SettingItem label="Performance alerts" description="CPU, memory, and disk warnings.">
          {#snippet icon()}<IconTile icon={Gauge} tone="cat-6" size="sm" />{/snippet}
          <Switch bind:checked={pushOnAlert} />
        </SettingItem>
        <Divider />
        <SettingItem label="Weekly digest" description="Summary of key metrics every Monday.">
          {#snippet icon()}<IconTile icon={CalendarDays} tone="cat-2" size="sm" />{/snippet}
          <Switch bind:checked={weeklyDigest} />
        </SettingItem>
      </FormSection>
    {/if}

    <!-- ── Members ──────────────────────────────────────────────── -->
    {#if tab === 'members'}
      <Card flush full>
        {#snippet headerActions()}
          <Button variant="filled" size="sm">Invite member</Button>
        {/snippet}
        <SimpleTable>
          <thead>
            <tr><th>Member</th><th>Role</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {#each members as m}
              <tr>
                <td>
                  <Flex gap="2.5" align="center">
                    <Avatar alt={m.name} size="sm" />
                    <div>
                      <p class="member-name">{m.name}</p>
                      <p class="member-email">{m.email}</p>
                    </div>
                  </Flex>
                </td>
                <td><Select value={m.role} options={roleOpts} /></td>
                <td>
                  <Chip
                    label={m.status === 'active' ? 'Active' : 'Pending'}
                    variant={m.status === 'active' ? 'success' : 'warning'}
                    size="sm"
                  />
                </td>
                <td><Button variant="ghost" size="sm">Remove</Button></td>
              </tr>
            {/each}
          </tbody>
        </SimpleTable>
      </Card>
    {/if}

    <!-- ── Security ─────────────────────────────────────────────── -->
    {#if tab === 'security'}
      <FormSection title="Authentication" description="Control how members sign in." layout="list">
        <SettingItem label="Two-factor authentication" description="Require 2FA for all workspace members.">
          {#snippet icon()}<IconTile icon={KeyRound} tone="cat-3" size="sm" />{/snippet}
          <Switch bind:checked={mfa} />
        </SettingItem>
        <Divider />
        <SettingItem label="Single sign-on (SSO)" description="Allow login via SAML or OIDC provider.">
          {#snippet icon()}<IconTile icon={LogIn} tone="cat-1" size="sm" />{/snippet}
          <Switch bind:checked={ssoEnabled} />
        </SettingItem>
      </FormSection>

      <FormSection title="Access Control" description="Restrict access by IP." layout="list">
        <SettingItem label="IP allowlist" description="Only allow access from specific IP ranges.">
          {#snippet icon()}<IconTile icon={Network} tone="cat-6" size="sm" />{/snippet}
          <Switch bind:checked={ipAllow} />
        </SettingItem>
        {#if ipAllow}
          <Divider />
          <div class="ip-ranges">
            <TextField
              label="Allowed IP ranges"
              bind:value={ipRange}
              placeholder="192.168.1.0/24, 10.0.0.1"
              description="Comma-separated CIDR ranges."
            />
          </div>
        {/if}
      </FormSection>

      <Card title="Active Sessions" flush full>
        {#each sessions as s}
          <div class="session-row">
            <div>
              <p class="session-device">
                {s.device}
                {#if s.current}<Chip label="current" size="sm" variant="brand" />{/if}
              </p>
              <p class="session-meta">{s.ip} · {s.last}</p>
            </div>
            {#if !s.current}
              <Button variant="ghost" size="sm">Revoke</Button>
            {/if}
          </div>
        {/each}
      </Card>
    {/if}
  {/snippet}
</AppSettings>

<style>
  .identity  { grid-column: 1 / -1; display: flex; align-items: center; gap: var(--ca-space-4); }
  .ip-ranges { padding-top: var(--ca-space-3); }
  .member-name   { margin: 0; font-size: var(--ca-font-size-body2); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
  .member-email  { margin: 0; font-size: var(--ca-font-size-micro); color: var(--ca-text-hint); }

  .session-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--ca-space-3-5) var(--ca-space-5);
    border-bottom: 1px solid var(--ca-outline-subtle);
    gap: var(--ca-space-4);
  }
  .session-row:last-child { border-bottom: none; }

  .session-device {
    display: flex;
    align-items: center;
    gap: var(--ca-space-2);
    margin: 0 0 var(--ca-space-0-5);
    font-size: var(--ca-font-size-body2);
    font-weight: var(--ca-font-weight-medium);
    color: var(--ca-text-primary);
  }

  .session-meta {
    margin: 0;
    font-size: var(--ca-font-size-micro);
    color: var(--ca-text-hint);
    font-family: var(--ca-font-mono);
  }
</style>

