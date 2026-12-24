<script lang="ts">
  import { Avatar, Button, Card, EditableSection, EmptyState, Flex, IconTile, PropertyList, PropertyRow, Screen, TextField, Timeline, UserCell } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { CalendarClock, Download, FileText, Handshake, MessageSquare, Phone } from '@lucide/svelte';

  type Deal = { next: string; owner: string; value: string; lines: { id: string; name: string; price: string }[] };
  const deal = createResource<Deal | null>(async () => ({
    next: 'Finance call on Thursday at 14:00, about the longer term.',
    owner: 'Ana Souza', value: '$48,000',
    lines: [{ id: 'plan', name: 'Team plan, 40 seats', price: '$38,400' }, { id: 'onboarding', name: 'Onboarding', price: '$6,000' }, { id: 'support', name: 'Priority support', price: '$3,600' }],
  }), { isEmpty: (d) => d === null });
  let terms = $state<Record<string, unknown>>({ term: '12 months', closes: 'January 21' });
  const people = [
    { name: 'Carla Mendes', note: 'Finance, signs the contract', href: '#carla' },
    { name: 'Diego Prado', note: 'Operations, daily user', href: '#diego' },
  ];
  const m = {
    empty: 'This deal no longer exists', next: 'What happens next', open: 'Open the invitation', proposal: 'Proposal', total: 'Total per year',
    people: 'People in the decision', properties: 'Properties', owner: 'Owner', value: 'Value', terms: 'Terms', term: 'Term', closes: 'Closes', activity: 'Activity',
  };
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
  {#snippet empty()}<EmptyState scene="file" title={m.empty} />{/snippet}
  {#snippet children(d)}
    <Card title={m.next}>
      <Flex align="center" gap="3" wrap>
        <IconTile icon={CalendarClock} tone="cat-3" />
        <p class="grow">{d?.next}</p>
        <Button variant="outlined" size="sm">{m.open}</Button>
      </Flex>
    </Card>
    <Card title={m.proposal}>
      <ul class="lines">
        {#each d?.lines ?? [] as line (line.id)}<li><span>{line.name}</span><strong>{line.price}</strong></li>{/each}
        <li class="total"><span>{m.total}</span><strong>{d?.value}</strong></li>
      </ul>
    </Card>
    <EditableSection
      title={m.terms}
      level={2}
      values={terms}
      fields={[{ key: 'term', label: m.term }, { key: 'closes', label: m.closes }]}
      onsave={(patch) => { terms = { ...terms, ...patch }; return true; }}
    >
      {#snippet edit({ draft })}
        <TextField label={m.term} bind:value={draft.term as string} />
        <TextField label={m.closes} bind:value={draft.closes as string} />
      {/snippet}
    </EditableSection>
    <Card title={m.people}>
      <div class="people">
        {#each people as p (p.name)}<UserCell size="md" {...p} />{/each}
      </div>
    </Card>
  {/snippet}
  {#snippet aside()}
    <PropertyList label={m.properties} level={2}>
      <PropertyRow label={m.owner}>{#snippet value()}<Flex as="span" align="center" gap="2"><Avatar alt={deal.data?.owner ?? ''} size="xs" decorative />{deal.data?.owner}</Flex>{/snippet}</PropertyRow>
      <PropertyRow label={m.value}>{#snippet value()}{deal.data?.value}{/snippet}</PropertyRow>
      <PropertyRow label={m.term}>{#snippet value()}{String(terms.term)}{/snippet}</PropertyRow>
      <PropertyRow label={m.closes}>{#snippet value()}{String(terms.closes)}{/snippet}</PropertyRow>
    </PropertyList>
  {/snippet}
  {#snippet feed()}
    <Card title={m.activity}>
      <Timeline items={[
        { label: 'Buyer asked for a longer term', description: 'Twelve months instead of six.', date: 'Today, 09:12', icon: MessageSquare, variant: 'info' },
        { label: 'Proposal sent', description: 'Version 2, with onboarding.', date: 'Monday', icon: FileText, variant: 'success' },
        { label: 'First call', description: 'Forty people, three offices.', date: 'December 4', icon: Phone },
      ]} />
    </Card>
  {/snippet}
</Screen>

<style>
  .grow { flex: 1 1 14rem; margin: 0; }
  .people { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ca-space-4); }
  .lines { display: grid; gap: var(--ca-space-3); margin: 0; padding: 0; list-style: none; }
  .lines li { display: flex; justify-content: space-between; gap: var(--ca-space-4); font-variant-numeric: tabular-nums; }
  .total { padding-block-start: var(--ca-space-3); border-block-start: var(--ca-border-width) solid var(--ca-edge-separator); }
</style>
