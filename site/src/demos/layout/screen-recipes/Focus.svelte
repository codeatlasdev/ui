<script lang="ts">
  import { Card, EmptyState, Flex, IconTile, Screen, UserCell, type CatTone, type IconComponent } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';
  import { CalendarRange, FileSignature, GraduationCap, Undo2 } from '@lucide/svelte';

  type Term = { icon: IconComponent; tone: CatTone; title: string; text: string };
  const proposal = createResource<Term[]>(async () => [
    { icon: CalendarRange, tone: 'cat-1', title: 'Twelve months, billed quarterly', text: 'The first invoice is dated January 5.' },
    { icon: GraduationCap, tone: 'cat-3', title: 'Onboarding included', text: 'Two sessions for the team in the first week.' },
    { icon: Undo2, tone: 'cat-5', title: 'Cancel with 30 days notice', text: 'You pay only for the quarter you are in.' },
  ]);
  const lines = [['Team plan, 40 seats', '$38,400'], ['Onboarding', '$6,000'], ['Priority support', '$3,600']];
  const total = '$48,000';
  const contact = { name: 'Bruno Lima', note: 'Answers in about an hour', href: '#bruno' };
  const m = { empty: 'This proposal was withdrawn', agree: 'What you agree to', costs: 'What it costs', total: 'Total per year', questions: 'Questions?' };
</script>

<Screen kind="focus" resource={proposal} entity={{ title: 'Review proposal', type: 'Acme Corp', icon: FileSignature, tone: 'cat-1' }} backHref="#deal" primary={{ id: 'accept', label: 'Accept proposal', run: () => {} }} secondary={[{ id: 'decline', label: 'Decline', run: () => {} }]}>
  {#snippet empty()}<EmptyState scene="file" title={m.empty} />{/snippet}
  {#snippet children(terms)}
    <Card title={m.agree}>
      <ul class="terms">
        {#each terms as t (t.title)}<Flex as="li" gap="3"><IconTile icon={t.icon} tone={t.tone} /><div><strong>{t.title}</strong><p>{t.text}</p></div></Flex>{/each}
      </ul>
    </Card>
    <Card title={m.costs}>
      <ul class="lines">
        {#each lines as [name, price] (name)}<li><span>{name}</span><span>{price}</span></li>{/each}
        <li class="total"><strong>{m.total}</strong><strong>{total}</strong></li>
      </ul>
    </Card>
    <Card title={m.questions}><UserCell size="md" {...contact} /></Card>
  {/snippet}
</Screen>

<style>
  .terms, .lines { display: grid; gap: var(--ca-space-4); margin: 0; padding: 0; list-style: none; }
  .terms p { margin: 0; color: var(--ca-text-secondary); }
  .lines { gap: var(--ca-space-3); }
  .lines li { display: flex; justify-content: space-between; gap: var(--ca-space-4); font-variant-numeric: tabular-nums; }
  .total { padding-block-start: var(--ca-space-3); border-block-start: var(--ca-border-width) solid var(--ca-edge-separator); }
</style>
