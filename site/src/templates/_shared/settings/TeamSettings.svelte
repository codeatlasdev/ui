<script lang="ts">
  import { Badge, Card, UserCell } from '@codeatlasdev/ui';
  import { team } from '../../torra/data/team';
</script>

<Card title="Who works here" headingLevel={2}>
  <ul>
    {#each team as person (person.email)}
      <li><UserCell name={person.name} note={person.job} /><Badge tone="neutral" subtle>{person.access}</Badge></li>
    {/each}
  </ul>
  <p>Editors plan and ship. Only an admin changes prices or sees the bank details.</p>
</Card>

<style>
  ul { --person-min: 18rem; list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--person-min)), 1fr)); column-gap: var(--ca-space-8); }
  li { display: flex; align-items: center; justify-content: space-between; gap: var(--ca-space-3); padding: var(--ca-space-3) 0; border-bottom: var(--ca-border-width) solid var(--ca-outline-subtle); }
  p { margin: var(--ca-space-3) 0 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
