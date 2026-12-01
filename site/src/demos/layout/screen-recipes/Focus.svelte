<script lang="ts">
  import { Card, EmptyState, Screen } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  const proposal = createResource<string[]>(async () => ['Twelve months, billed quarterly.', 'Onboarding included.', 'Cancel with 30 days notice.']);
</script>

<Screen kind="focus" resource={proposal} entity={{ title: 'Review proposal', type: 'Acme Corp' }} backHref="#deal" primary={{ id: 'accept', label: 'Accept proposal', run: () => {} }} secondary={[{ id: 'decline', label: 'Decline', run: () => {} }]}>
  {#snippet empty()}<EmptyState title="This proposal was withdrawn" />{/snippet}
  {#snippet children(terms)}
    <Card title="Terms">
      <ul>{#each terms as t (t)}<li>{t}</li>{/each}</ul>
    </Card>
  {/snippet}
</Screen>
