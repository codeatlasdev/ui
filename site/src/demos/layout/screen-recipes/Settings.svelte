<script lang="ts">
  import { Card, EmptyState, Flex, IconTile, Screen, SettingGroup, SettingItem, Switch, type CatTone, type IconComponent } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { AlarmClock, AtSign, Bell, CalendarDays, Mail, Moon, Receipt, Smartphone } from '@lucide/svelte';

  let prefsNow = $state({ digest: true, mentions: false, invoices: true, push: true, meetings: true, quiet: true });
  const prefs = createResource(async () => prefsNow);
  const groups: { title: string; about: string; items: { key: keyof typeof prefsNow; icon: IconComponent; label: string; about: string }[] }[] = [
    { title: 'Email', about: 'Sent to ana@acme.example.', items: [
      { key: 'digest', icon: CalendarDays, label: 'Weekly digest', about: 'Monday at 8:00, with the numbers of the week.' },
      { key: 'mentions', icon: AtSign, label: 'Mentions', about: 'When someone writes your name in a note.' },
      { key: 'invoices', icon: Receipt, label: 'Late invoices', about: 'The morning after a due date.' },
    ] },
    { title: 'Phone', about: 'On the devices where you are signed in.', items: [
      { key: 'push', icon: Smartphone, label: 'Push messages', about: 'New messages and signed deals.' },
      { key: 'meetings', icon: AlarmClock, label: 'Meeting reminders', about: 'Fifteen minutes before a call.' },
      { key: 'quiet', icon: Moon, label: 'Quiet hours', about: 'Nothing from 20:00 to 8:00.' },
    ] },
  ];
  const count = $derived([prefsNow.digest, prefsNow.mentions, prefsNow.invoices].filter(Boolean).length);
  const week: { icon: IconComponent; tone: CatTone; text: string }[] = $derived([
    { icon: Mail, tone: 'cat-1', text: `${count} ${count === 1 ? 'kind' : 'kinds'} of email${prefsNow.digest ? ', the digest on Monday' : ''}` },
    { icon: Smartphone, tone: 'cat-3', text: prefsNow.push ? 'Messages on your phone' : 'Nothing on your phone' },
    { icon: Moon, tone: 'cat-5', text: prefsNow.quiet ? 'Silent from 20:00 to 8:00' : 'Any hour of the day' },
  ]);
  const m = { empty: 'Nothing to configure', week: 'Your week, as set' };
</script>

<Screen kind="settings" resource={prefs} entity={{ title: 'Notifications', icon: Bell, tone: 'cat-6' }} primary={{ id: 'save', label: 'Save changes', run: () => {} }}>
  {#snippet empty()}<EmptyState title={m.empty} />{/snippet}
  {#snippet children()}
    {#each groups as g (g.title)}
      <section>
        <h2>{g.title}</h2>
        <p class="about">{g.about}</p>
        <SettingGroup label={g.title}>
          {#each g.items as i (i.key)}
            <SettingItem label={i.label} description={i.about}>{#snippet icon()}<i.icon size={18} />{/snippet}<Switch bind:checked={prefsNow[i.key]} /></SettingItem>
          {/each}
        </SettingGroup>
      </section>
    {/each}
  {/snippet}
  {#snippet aside()}
    <Card title={m.week} gap="md">
      {#each week as w (w.icon)}<Flex align="center" gap="3"><IconTile icon={w.icon} tone={w.tone} size="sm" /><span class="line">{w.text}</span></Flex>{/each}
    </Card>
  {/snippet}
</Screen>

<style>
  h2 { margin: 0; font-size: var(--ca-font-size-body1); }
  .about { margin: 0 0 var(--ca-space-3); color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  .line { font-size: var(--ca-font-size-body2); }
</style>
