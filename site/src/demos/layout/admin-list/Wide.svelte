<script lang="ts">
  import {
    Button, Card, Drawer, EmptyState, FilterBar, PageShell, Pagination, RecordCell, RecordList, RecordRow, SearchField,
  } from '@codeatlasdev/ui';
  import { Inbox, SearchX } from '@lucide/svelte';

  interface Props {
    /** `apply` collects the filters in one sheet (what a phone gets); unset follows the width. */
    mode?: 'instant' | 'apply';
  }
  let { mode }: Props = $props();

  type Customer = { id: string; name: string; plan: string; status: 'active' | 'paused'; since: string; history: string[]; related: string[] };
  const all: Customer[] = [
    { id: 'c1', name: 'Atlas Co', plan: 'Business', status: 'active', since: 'Mar 2026', history: ['Plan changed to Business', 'Owner set to Ana Lima'], related: ['Contract 2026-14', 'Invoice 3021'] },
    { id: 'c2', name: 'Boreal Labs', plan: 'Starter', status: 'active', since: 'Apr 2026', history: [], related: [] },
    { id: 'c3', name: 'Cinder Foods', plan: 'Business', status: 'paused', since: 'May 2026', history: ['Paused by billing'], related: ['Invoice 3044'] },
    { id: 'c4', name: 'Delta Freight', plan: 'Team', status: 'active', since: 'Jun 2026', history: [], related: ['Contract 2026-21'] },
    { id: 'c5', name: 'Ember Studio', plan: 'Starter', status: 'paused', since: 'Jun 2026', history: [], related: [] },
    { id: 'c6', name: 'Fjord Energy', plan: 'Team', status: 'active', since: 'Jul 2026', history: ['Owner set to João Lima'], related: [] },
    { id: 'c7', name: 'Garnet Retail', plan: 'Business', status: 'active', since: 'Aug 2026', history: [], related: ['Invoice 3102'] },
    { id: 'c8', name: 'Harbor Media', plan: 'Starter', status: 'active', since: 'Sep 2026', history: [], related: [] },
  ];
  const perPage = 4;

  let q = $state('');
  let status = $state('all');
  let page = $state(1);
  let openId = $state<string | null>(null);

  const matches = $derived(
    all.filter((c) => (status === 'all' || c.status === status) && c.name.toLowerCase().includes(q.trim().toLowerCase()))
  );
  const rows = $derived(matches.slice((page - 1) * perPage, page * perPage));
  const detail = $derived(all.find((c) => c.id === openId) ?? null);

  const filters = [
    {
      id: 'status',
      label: 'Status',
      defaultValue: 'all',
      options: [
        { value: 'active', label: 'Active' },
        { value: 'paused', label: 'Paused' },
      ],
    },
  ];
</script>

<div class="admin-stage">
  <PageShell title="Customers" description={`${matches.length} customers`}>
    {#snippet actions()}<Button size="sm">New customer</Button>{/snippet}

    <div class="admin-bar">
      <SearchField label="Search customers" onsearch={(v) => { q = v; page = 1; }} count={matches.length} />
      <FilterBar {filters} value={{ status }} count={matches.length} {mode} onchange={(next) => { status = next.status; page = 1; }} />
    </div>

    {#if rows.length === 0}
      <EmptyState icon={SearchX} title="No customers match" description="Change the search or clear the filters." />
    {:else}
      <Card full flush>
        <RecordList columns="minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr) 7rem" actions labels={['Customer', 'Plan', 'Status', 'Since']} aria-label="Customers">
          {#each rows as c (c.id)}
            <RecordRow>
              {#snippet identity()}
                <button type="button" class="admin-open" onclick={() => (openId = c.id)}>{c.name}</button>
              {/snippet}
              <RecordCell label="Plan">{c.plan}</RecordCell>
              <RecordCell label="Status">{c.status}</RecordCell>
              <RecordCell label="Since">{c.since}</RecordCell>
              {#snippet actions()}
                <Button variant="ghost" size="sm" aria-label={`Open ${c.name}`} onclick={() => (openId = c.id)}>Open</Button>
              {/snippet}
            </RecordRow>
          {/each}
        </RecordList>
      </Card>
      <Pagination count={matches.length} {perPage} {page} onPageChange={(p) => (page = p)} />
    {/if}
  </PageShell>

  <Drawer open={openId !== null} inline title={detail?.name ?? 'Customer'} side="right" onOpenChange={(o) => !o && (openId = null)}>
    {#if detail}
      <section aria-labelledby="ad-summary">
        <h3 id="ad-summary">Summary</h3>
        <dl class="admin-facts">
          <dt>Plan</dt><dd>{detail.plan}</dd>
          <dt>Status</dt><dd>{detail.status}</dd>
          <dt>Customer since</dt><dd>{detail.since}</dd>
        </dl>
      </section>
      <section aria-labelledby="ad-related">
        <h3 id="ad-related">Related</h3>
        {#if detail.related.length}
          <ul>{#each detail.related as r (r)}<li>{r}</li>{/each}</ul>
        {:else}
          <EmptyState size="row" icon={Inbox} title="No related records" description="Contracts and invoices of this customer show here." />
        {/if}
      </section>
      <section aria-labelledby="ad-history">
        <h3 id="ad-history">History</h3>
        {#if detail.history.length}
          <ol>{#each detail.history as h (h)}<li>{h}</li>{/each}</ol>
        {:else}
          <EmptyState size="row" icon={Inbox} title="No history yet" description="Changes to the record show here." />
        {/if}
      </section>
      <section aria-labelledby="ad-activity">
        <h3 id="ad-activity">Activity</h3>
        <EmptyState size="row" icon={Inbox} title="No activity" description="Sign-ins and exports show here." />
      </section>
    {/if}
  </Drawer>
</div>

<style>
  /* Demo frame only: in a route the shell already fills the page. */
  .admin-stage {
    --ca-vh: 34rem;
    position: relative;
    width: 100%;
    height: 34rem;
    contain: layout paint;
    /* WebKit stops painting what a fixed box holds under containment alone, once the page scrolls; a transform cures it. */
    translate: 0;
    overflow: auto;
    border-radius: var(--ca-radius-lg);
    box-shadow: inset 0 0 0 1px var(--ca-outline-subtle);
  }
  .admin-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ca-space-2) var(--ca-space-3); margin-block-end: var(--ca-space-4); }
  .admin-bar :global(.ca-search-field) { flex: 1 1 14rem; }
  .admin-open { padding: 0; border: none; background: none; color: var(--ca-text-primary); font: inherit; font-weight: var(--ca-font-weight-semibold); text-align: start; }
  .admin-facts { display: grid; grid-template-columns: auto 1fr; gap: var(--ca-space-2) var(--ca-space-4); margin: 0; font-size: var(--ca-font-size-body2); }
  .admin-facts dt { color: var(--ca-text-secondary); }
  .admin-facts dd { margin: 0; }
  section + section { margin-block-start: var(--ca-space-5); }
</style>
