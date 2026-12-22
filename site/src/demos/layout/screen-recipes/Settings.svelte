<script lang="ts">
  import { Card, EmptyState, IconTile, Screen, SettingGroup, SettingItem, Switch } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { AlarmClock, AtSign, Bell, CalendarDays, Mail, Moon, Receipt, Smartphone } from '@lucide/svelte';

  let prefsNow = $state({ digest: true, mentions: false, invoices: true, push: true, meetings: true, quiet: true });
  const prefs = createResource(async () => prefsNow);
  const count = $derived([prefsNow.digest, prefsNow.mentions, prefsNow.invoices].filter(Boolean).length);
</script>

<Screen kind="settings" resource={prefs} entity={{ title: 'Notifications', icon: Bell, tone: 'cat-6' }} primary={{ id: 'save', label: 'Save changes', run: () => {} }}>
  {#snippet empty()}<EmptyState title="Nothing to configure" />{/snippet}
  {#snippet children()}
    <section>
      <h2>Email</h2>
      <p class="about">Sent to ana@acme.example.</p>
      <SettingGroup label="Email">
        <SettingItem label="Weekly digest" description="Monday at 8:00, with the numbers of the week.">{#snippet icon()}<CalendarDays size={18} />{/snippet}<Switch bind:checked={prefsNow.digest} aria-label="Weekly digest" /></SettingItem>
        <SettingItem label="Mentions" description="When someone writes your name in a note.">{#snippet icon()}<AtSign size={18} />{/snippet}<Switch bind:checked={prefsNow.mentions} aria-label="Mentions" /></SettingItem>
        <SettingItem label="Late invoices" description="The morning after a due date.">{#snippet icon()}<Receipt size={18} />{/snippet}<Switch bind:checked={prefsNow.invoices} aria-label="Late invoices" /></SettingItem>
      </SettingGroup>
    </section>
    <section>
      <h2>Phone</h2>
      <p class="about">On the devices where you are signed in.</p>
      <SettingGroup label="Phone">
        <SettingItem label="Push messages" description="New messages and signed deals.">{#snippet icon()}<Smartphone size={18} />{/snippet}<Switch bind:checked={prefsNow.push} aria-label="Push messages" /></SettingItem>
        <SettingItem label="Meeting reminders" description="Fifteen minutes before a call.">{#snippet icon()}<AlarmClock size={18} />{/snippet}<Switch bind:checked={prefsNow.meetings} aria-label="Meeting reminders" /></SettingItem>
        <SettingItem label="Quiet hours" description="Nothing from 20:00 to 8:00.">{#snippet icon()}<Moon size={18} />{/snippet}<Switch bind:checked={prefsNow.quiet} aria-label="Quiet hours" /></SettingItem>
      </SettingGroup>
    </section>
  {/snippet}
  {#snippet aside()}
    <Card title="Your week, as set" gap="md">
      <div class="line"><IconTile icon={Mail} tone="cat-1" size="sm" /><span>{count} {count === 1 ? 'kind' : 'kinds'} of email{prefsNow.digest ? ', the digest on Monday' : ''}</span></div>
      <div class="line"><IconTile icon={Smartphone} tone="cat-3" size="sm" /><span>{prefsNow.push ? 'Messages on your phone' : 'Nothing on your phone'}</span></div>
      <div class="line"><IconTile icon={Moon} tone="cat-5" size="sm" /><span>{prefsNow.quiet ? 'Silent from 20:00 to 8:00' : 'Any hour of the day'}</span></div>
    </Card>
  {/snippet}
</Screen>

<style>
  h2 { margin: 0; font-size: var(--ca-font-size-body1); }
  .about { margin: 0 0 var(--ca-space-3); color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  .line { display: flex; align-items: center; gap: var(--ca-space-3); font-size: var(--ca-font-size-body2); }
</style>
