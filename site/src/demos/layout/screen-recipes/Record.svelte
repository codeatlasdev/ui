<script lang="ts">
  import { Avatar, Button, Card, EmptyState, IconTile, PropertyList, PropertyRow, Screen, Timeline, UserCell } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { CalendarClock, Download, FileText, Handshake, MessageSquare, Phone } from '@lucide/svelte';

  type Deal = { owner: string; value: string; term: string; closes: string; lines: { name: string; price: string }[] };
  const deal = createResource<Deal | null>(async () => ({
    owner: 'Ana Souza', value: '$48,000', term: '12 months', closes: 'January 21',
    lines: [{ name: 'Team plan, 40 seats', price: '$38,400' }, { name: 'Onboarding', price: '$6,000' }, { name: 'Priority support', price: '$3,600' }],
  }), { isEmpty: (d) => d === null });
</script>

<Screen
  kind="record"
  resource={deal}
  entity={{ title: 'Renewal of Acme Corp', id: 'd1f21275', type: 'Deal', icon: Handshake, tone: 'cat-1' }}
  primary={{ id: 'send', label: 'Send proposal', run: () => {} }}
  secondary={[{ id: 'export', label: 'Export', icon: Download, run: () => {} }]}
  destructive={[{ id: 'delete', label: 'Delete deal', run: () => {}, confirm: 'Delete this deal?' }]}
  status={[{ tone: 'warning', label: 'Overdue invoice' }]}
>
  {#snippet empty()}<EmptyState scene="file" title="This deal no longer exists" />{/snippet}
  {#snippet children(d)}
    <Card title="What happens next">
      <div class="next">
        <IconTile icon={CalendarClock} tone="cat-3" />
        <p>Finance call on Thursday at 14:00, about the longer term.</p>
        <Button variant="outlined" size="sm">Open the invitation</Button>
      </div>
    </Card>
    <Card title="Proposal">
      <ul class="lines">
        {#each d?.lines ?? [] as line (line.name)}<li><span>{line.name}</span><strong>{line.price}</strong></li>{/each}
        <li class="total"><span>Total per year</span><strong>{d?.value}</strong></li>
      </ul>
    </Card>
    <Card title="People in the decision">
      <div class="people">
        <UserCell size="md" name="Carla Mendes" note="Finance, signs the contract" href="#carla" />
        <UserCell size="md" name="Diego Prado" note="Operations, daily user" href="#diego" />
      </div>
    </Card>
  {/snippet}
  {#snippet aside()}
    <PropertyList label="Properties">
      <PropertyRow label="Owner">{#snippet value()}<span class="person"><Avatar alt="Ana Souza" size="xs" decorative />{deal.data?.owner}</span>{/snippet}</PropertyRow>
      <PropertyRow label="Value">{#snippet value()}{deal.data?.value}{/snippet}</PropertyRow>
      <PropertyRow label="Term">{#snippet value()}{deal.data?.term}{/snippet}</PropertyRow>
      <PropertyRow label="Closes">{#snippet value()}{deal.data?.closes}{/snippet}</PropertyRow>
    </PropertyList>
  {/snippet}
  {#snippet feed()}
    <Card title="Activity">
      <Timeline items={[
        { label: 'Buyer asked for a longer term', description: 'Twelve months instead of six.', date: 'Today, 09:12', icon: MessageSquare, variant: 'info' },
        { label: 'Proposal sent', description: 'Version 2, with onboarding.', date: 'Monday', icon: FileText, variant: 'success' },
        { label: 'First call', description: 'Forty people, three offices.', date: 'December 4', icon: Phone },
      ]} />
    </Card>
  {/snippet}
</Screen>

<style>
  .next { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-3); }
  .next p { flex: 1 1 14rem; margin: 0; }
  .people { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ca-space-4); }
  .lines { display: grid; gap: var(--ca-space-3); margin: 0; padding: 0; list-style: none; }
  .lines li { display: flex; justify-content: space-between; gap: var(--ca-space-4); font-variant-numeric: tabular-nums; }
  .total { padding-block-start: var(--ca-space-3); border-block-start: var(--ca-border-width) solid var(--ca-outline-subtle); }
  .person { display: inline-flex; align-items: center; gap: var(--ca-space-2); }
</style>
