<script lang="ts">
  import { Boundary, Button, SegmentedControl, UserCell } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  type Outcome = 'data' | 'empty' | 'error';
  let outcome = $state<Outcome>('data');
  const people = [
    { name: 'Ana Souza', email: 'ana@northwind.dev' },
    { name: 'Bruno Lima', email: 'bruno@northwind.dev' },
    { name: 'Carla Dias', email: 'carla@northwind.dev' },
  ];

  // A load that takes 1.2 s and ends the way the control says.
  const team = createResource(
    (signal) =>
      new Promise<typeof people>((resolve, reject) => {
        const t = setTimeout(() => {
          if (outcome === 'error') reject(new Error('The server did not answer.'));
          else resolve(outcome === 'empty' ? [] : people);
        }, 1200);
        signal.addEventListener('abort', () => clearTimeout(t));
      })
  );
</script>

<div class="lc">
  <div class="lc__bar">
    <SegmentedControl
      aria-label="How the load ends"
      size="sm"
      bind:value={outcome}
      items={[
        { value: 'data', label: 'Data' },
        { value: 'empty', label: 'Empty' },
        { value: 'error', label: 'Error' },
      ]}
    />
    <Button size="sm" variant="outlined" onclick={() => team.reload()}>Load again</Button>
  </div>
  <Boundary resource={team} shape="list:3" delay={300} emptyLabel="No one on this team yet">
    {#snippet children(list)}
      <ul class="lc__list">
        {#each list as p (p.email)}<li><UserCell name={p.name} email={p.email} /></li>{/each}
      </ul>
    {/snippet}
    {#snippet empty()}<p class="lc__note">No one on this team yet. Invite the first person.</p>{/snippet}
  </Boundary>
</div>

<style>
  .lc { display: grid; gap: var(--ca-space-4); max-inline-size: 28rem; margin-inline: auto; }
  .lc__bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ca-space-3); }
  .lc__list { display: grid; gap: var(--ca-space-3); margin: 0; padding: 0; list-style: none; }
  .lc__note { margin: 0; color: var(--ca-text-secondary); }
</style>
