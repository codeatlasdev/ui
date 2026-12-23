<script lang="ts">
  import { Avatar, Badge, Card, EmptyState, Screen, Select, TextArea, TextField, type CatTone } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { Handshake } from '@lucide/svelte';

  const stages: { value: string; label: string; tone: CatTone }[] = [
    { value: 'new', label: 'New', tone: 'cat-1' },
    { value: 'talking', label: 'Talking', tone: 'cat-3' },
    { value: 'proposal', label: 'Proposal', tone: 'cat-5' },
  ];
  let draft = $state({ name: 'Renewal of Acme Corp', company: 'Acme Corp', value: '$48,000', stage: 'proposal', next: 'Call the finance team on Thursday' });
  const deal = createResource(async () => draft);
  const stage = $derived(stages.find((s) => s.value === draft.stage) ?? stages[0]);
  const m = {
    empty: 'This deal no longer exists', details: 'Details', name: 'Name', company: 'Company', value: 'Value per year',
    progress: 'Progress', stage: 'Stage', next: 'Next step', nextHint: 'Shown on the card, so the team knows what waits.',
    preview: 'On the board', untitled: 'Untitled deal', nothing: 'No next step',
  };
</script>

<Screen kind="form" resource={deal} entity={{ title: 'Edit deal', icon: Handshake, tone: 'cat-1' }} backHref="#deals" primary={{ id: 'save', label: 'Save deal', run: () => {} }} secondary={[{ id: 'cancel', label: 'Cancel', run: () => {} }]}>
  {#snippet empty()}<EmptyState title={m.empty} />{/snippet}
  {#snippet children()}
    <Card title={m.details} gap="md">
      <TextField label={m.name} bind:value={draft.name} />
      <TextField label={m.company} bind:value={draft.company} />
      <TextField label={m.value} bind:value={draft.value} />
    </Card>
    <Card title={m.progress} gap="md">
      <Select label={m.stage} options={stages} bind:value={draft.stage} />
      <TextArea label={m.next} bind:value={draft.next} description={m.nextHint} />
    </Card>
  {/snippet}
  {#snippet aside()}
    <Card title={m.preview}>
      <div class="deal">
        <Avatar alt={draft.company} shape="rounded" decorative />
        <div class="text">
          <strong>{draft.name || m.untitled}</strong>
          <span>{draft.next || m.nothing}</span>
          <span class="foot"><Badge tone={stage.tone} subtle>{stage.label}</Badge>{draft.value}</span>
        </div>
      </div>
    </Card>
  {/snippet}
</Screen>

<style>
  .deal { display: flex; gap: var(--ca-space-3); }
  .text { display: grid; gap: var(--ca-space-1); min-inline-size: 0; overflow-wrap: anywhere; font-size: var(--ca-font-size-body2); }
  .text span { color: var(--ca-text-secondary); }
  .foot { display: flex; align-items: center; gap: var(--ca-space-2); font-variant-numeric: tabular-nums; }
</style>
