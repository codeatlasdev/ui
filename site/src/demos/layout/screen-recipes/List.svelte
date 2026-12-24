<script lang="ts">
  import { Badge, Button, Card, EmptyState, Screen, toast, Toaster, UserCell, type CatTone } from '@codeatlasdev/ui';
  import { createCaColumnHelper, DataTable } from '@codeatlasdev/ui/table';
  import { renderSnippet } from '@tanstack/svelte-table';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { Archive, Download, Handshake } from '@lucide/svelte';

  type Stage = 'New' | 'Talking' | 'Proposal';
  const tone: Record<Stage, CatTone> = { New: 'cat-1', Talking: 'cat-3', Proposal: 'cat-5' };
  type Deal = { company: string; contact: string; next: string; stage: Stage; value: string };
  const deals = createResource<Deal[]>(async () => [
    { company: 'Riverside School', contact: 'Marta Lopes', next: 'Contract with legal', stage: 'Proposal', value: '$27,000' },
    { company: 'Cedar Architects', contact: 'Jonas Weber', next: 'Demo on Thursday', stage: 'Talking', value: '$18,500' },
    { company: 'Atlas Couriers', contact: 'Priya Nair', next: 'Waiting for a signature', stage: 'Proposal', value: '$15,900' },
    { company: 'Lumen Studio', contact: 'Hugo Martin', next: 'Answer the security form', stage: 'Talking', value: '$12,400' },
    { company: 'Harbor Clinic', contact: 'Grace Kim', next: 'Send the price list', stage: 'New', value: '$9,800' },
    { company: 'Northwind Bakery', contact: 'Tomás Rocha', next: 'Call back today', stage: 'New', value: '$4,200' },
    { company: 'Pine Street Gym', contact: 'Lena Fischer', next: 'Find who decides', stage: 'New', value: '$3,100' },
    { company: 'Bluebird Travel', contact: 'Omar Haddad', next: 'Ask for the budget', stage: 'New', value: '$2,800' },
    { company: 'Moss Garden', contact: 'Ines Duarte', next: 'Send two references', stage: 'New', value: '$1,900' },
  ]);
  const col = createCaColumnHelper<Deal>();
  const columns = col.columns([
    col.accessor('company', { header: 'Company', cell: (c) => renderSnippet(who, c.row.original), meta: { mobile: 'title' } }),
    col.accessor('next', { header: 'Next step', meta: { mobile: 'subtitle' } }),
    col.accessor('stage', { header: 'Stage', cell: (c) => renderSnippet(stage, c.getValue()) }),
    col.accessor('value', { header: 'Value', meta: { align: 'end' } }),
  ]);
  let selected = $state<string[]>([]);
  let archived = $state<string[]>([]);
  function archive(ids: string[]) {
    archived = [...archived, ...ids];
    selected = [];
    toast.success(`${ids.length} archived`);
  }
  const today = [
    { name: 'Northwind Bakery', note: 'Asked for a call before 17:00', href: '#deal' },
    { name: 'Harbor Clinic', note: 'Price list promised for today', href: '#deal' },
  ];
  const m = {
    empty: 'No deals yet', start: 'Create the first one to start the pipeline.', import: 'Import deals', today: 'To do today',
  };
</script>

<Screen kind="list" resource={deals} entity={{ title: 'Deals', icon: Handshake, tone: 'cat-1' }} primary={{ id: 'new', label: 'New deal', run: () => {} }} secondary={[{ id: 'export', label: 'Export', icon: Download, run: () => {} }]}>
  {#snippet empty()}
    <EmptyState scene="list" title={m.empty} description={m.start}>
      {#snippet actions()}<Button variant="outlined" size="sm">{m.import}</Button>{/snippet}
    </EmptyState>
  {/snippet}
  {#snippet children(rows)}
    <DataTable
      {columns}
      data={rows.filter((d) => !archived.includes(d.company))}
      rowId={(d) => d.company}
      sortableHeaders
      bind:selected
      bulkActions={(ids) => [{ label: 'Archive', icon: Archive, confirm: { title: `Archive ${ids.length} deals?`, description: 'They leave this list.' }, onSelect: () => archive(ids) }]}
    />
    <Toaster />
  {/snippet}
  {#snippet aside()}
    <Card title={m.today} gap="md">
      {#each today as t (t.name)}<UserCell {...t} />{/each}
    </Card>
  {/snippet}
</Screen>

{#snippet who(d: Deal)}<UserCell size="md" name={d.company} note={d.contact} href="#deal" />{/snippet}
{#snippet stage(value: Stage)}<Badge tone={tone[value]} subtle size="md">{value}</Badge>{/snippet}
