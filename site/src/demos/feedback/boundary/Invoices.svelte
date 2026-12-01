<script lang="ts">
  import { Boundary, Button, EmptyState, Stack } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  type Answer = 'rows' | 'none' | 'fail';
  let answer = $state<Answer>('rows');

  // A slow API: 1.5 s, then rows, nothing, or a failure. `signal` cancels the wait when a reload replaces it.
  const invoices = createResource<string[]>((signal) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (answer === 'fail') reject(new Error('offline'));
        else resolve(answer === 'none' ? [] : ['Invoice 1042', 'Invoice 1043', 'Invoice 1044', 'Invoice 1045']);
      }, 1500);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('aborted', 'AbortError'));
      });
    })
  );

  function ask(next: Answer) {
    answer = next;
    void invoices.reload();
  }
</script>

<Stack gap="4">
  <Stack direction="row" gap="2" wrap>
    <Button variant="outlined" size="sm" onclick={() => ask('rows')}>Load rows</Button>
    <Button variant="outlined" size="sm" onclick={() => ask('none')}>Load nothing</Button>
    <Button variant="outlined" size="sm" onclick={() => ask('fail')}>Fail</Button>
  </Stack>
  <Boundary resource={invoices} shape="list:4" label="Loading invoices">
    {#snippet empty()}
      <EmptyState title="No invoices yet" description="They appear here once a customer is billed." />
    {/snippet}
    {#snippet children(rows)}
      <ul class="invoices">
        {#each rows as row (row)}<li class="invoices__row">{row}</li>{/each}
      </ul>
    {/snippet}
  </Boundary>
</Stack>

<style>
  .invoices { display: grid; gap: var(--ca-boundary-gap, var(--ca-space-2)); margin: 0; padding: 0; list-style: none; }
  .invoices__row { display: flex; align-items: center; block-size: var(--ca-boundary-row, 3rem); padding-inline: var(--ca-space-3); border-radius: var(--ca-radius-md); background: var(--ca-action-hover); }
</style>
