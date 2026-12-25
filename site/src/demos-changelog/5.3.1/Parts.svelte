<script lang="ts">
  import { CalendarDate, ChipGroup, MentionField, MoodCheckin, OrgChart, PeriodStepper, SaveBar, TeamPulse, TextField, TimePlayer } from '@codeatlasdev/ui';

  const parts = ['OrgChart', 'TeamPulse', 'TimePlayer', 'MentionField', 'SaveBar', 'PeriodStepper'] as const;
  let shown = $state('OrgChart');

  let team = $state([
    { id: '1', name: 'Marina Costa', role: 'Chief executive' },
    { id: '2', boss: '1', name: 'Rafael Lima', role: 'Head of product' },
    { id: '3', boss: '1', name: 'Priya Nair', role: 'Head of engineering' },
    { id: '4', boss: '2', name: 'Julia Rocha', role: 'Product designer' },
    { id: '5', boss: '3', name: 'Daniel Okafor', role: 'Tech lead' },
  ]);
  let mood = $state<string>();
  const days = Array.from({ length: 30 }, (_, i) => new Date(2026, 10, i + 1));
  const orders = [12, 18, 15, 22, 31, 40, 9, 14, 19, 17, 25, 36, 44, 11, 16, 21, 20, 29, 38, 47, 13, 18, 24, 23, 33, 41, 52, 15, 22, 27];
  const people = [{ id: 'u1', label: 'maria', hint: 'Design' }, { id: 'u2', label: 'rafael', hint: 'Product' }];
  let comment = $state('');
  let month = $state(new CalendarDate(2026, 11, 1));
  let saved = $state('Harbour Cycles');
  let shop = $state('Harbour Cycles, Porto');
</script>

<div class="parts">
  <ChipGroup label="New component" hideLabel items={parts.map((value) => ({ value, label: value }))} bind:value={shown} />
  <div class="stage">
    {#if shown === 'TeamPulse'}
      <div class="col">
        <MoodCheckin value={mood} onchange={(value) => { mood = value; }} />
        <TeamPulse data={{ answered: 8, total: 11, counts: { bad: 1, okay: 2, good: 4, great: 1 } }} />
      </div>
    {:else if shown === 'TimePlayer'}
      <TimePlayer {days} values={orders} label="Orders by day" format={(n) => `${n} orders`} />
    {:else if shown === 'MentionField'}
      <div class="col"><MentionField label="Comment" placeholder="Write a comment, @ to mention" bind:value={comment} triggers={[{ char: '@', label: 'People', items: (q) => people.filter((p) => p.label.includes(q.toLowerCase())) }]} /></div>
    {:else if shown === 'SaveBar'}
      <div class="col">
        <TextField label="Shop name" bind:value={shop} />
        <SaveBar dirty={shop !== saved} shortcut={false} onsave={() => (saved = shop)} ondiscard={() => (shop = saved)} />
      </div>
    {:else if shown === 'PeriodStepper'}
      <PeriodStepper bind:value={month} locale="en-US" />
    {:else}
      <OrgChart nodes={team} getId={(p) => p.id} parentId={(p) => p.boss} getLabel={(p) => p.name} label="Company"
        onmove={({ item, parent }) => (team = team.map((p) => (p.id === item.id ? { ...p, boss: parent?.id } : p)))}>
        {#snippet node(person)}<span class="person"><strong>{person.name}</strong><small>{person.role}</small></span>{/snippet}
      </OrgChart>
    {/if}
  </div>
</div>

<style>
  .parts { display: grid; gap: var(--ca-space-5); inline-size: 100%; }
  .stage { --stage-height: 26rem; display: grid; align-items: center; justify-items: center; min-block-size: var(--stage-height); }
  .stage > :global(*) { max-inline-size: 100%; }
  .stage > :global(:not(.ca-period)) { inline-size: 100%; }
  .person { display: grid; text-align: start; overflow-wrap: anywhere; }
  .person small { color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
  .col { --col-max: 30rem; display: grid; gap: var(--ca-space-5); max-inline-size: var(--col-max); }
</style>
