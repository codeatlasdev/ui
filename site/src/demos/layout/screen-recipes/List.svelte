<script lang="ts">
  import { Badge, Button, Card, EmptyState, Screen, UserCell, type CatTone } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { Download, Handshake } from '@lucide/svelte';

  type Stage = 'New' | 'Talking' | 'Proposal';
  const tone: Record<Stage, CatTone> = { New: 'cat-1', Talking: 'cat-3', Proposal: 'cat-5' };
  const deals = createResource<{ company: string; contact: string; next: string; stage: Stage; value: string }[]>(async () => [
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
    <ul class="rows">
      {#each rows as row (row.company)}
        <!-- On a phone, two lines: who and how much, then what is next and the stage. -->
        <li>
          <UserCell size="md" name={row.company} note={row.contact} href="#deal" />
          <span class="next">{row.next}</span>
          <span class="stage"><Badge tone={tone[row.stage]} subtle size="md">{row.stage}</Badge></span>
          <span class="value">{row.value}</span>
        </li>
      {/each}
    </ul>
  {/snippet}
  {#snippet aside()}
    <Card title={m.today} gap="md">
      {#each today as t (t.name)}<UserCell {...t} />{/each}
    </Card>
  {/snippet}
</Screen>

<style>
  .rows { container-type: inline-size; margin: 0; padding: 0; list-style: none; }
  .rows li { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: var(--ca-space-2) var(--ca-space-4); padding-block: var(--ca-space-3); border-block-end: var(--ca-border-width) solid var(--ca-edge-separator); }
  .next { color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  .value { justify-self: end; font-variant-numeric: tabular-nums; font-weight: var(--ca-font-weight-semibold); }
  @container (max-width: 39.99rem) { .rows li { grid-template-columns: minmax(0, 1fr) auto; } .next, .stage { order: 1; } .stage { justify-self: end; } }
</style>
