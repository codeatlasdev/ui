<script lang="ts">
  import { CodeSnippet } from '@codeatlasdev/ui/code';

  const svelte = `<AppList title="Users" data={ALL} searchKeys={['name', 'email']} perPage={8}>
  {#snippet children(list)}
    {#each list.rows as u (u.id)}
      <tr><td>{u.name}</td></tr>
    {/each}
  {/snippet}
</AppList>`;

  const ts = `const list = useListState({
  data: ALL,
  perPage: 8,
  searchKeys: ['name', 'email'],
});`;

  const css = `/* Using design tokens */
.my-component {
  font-size: var(--ca-font-size-body2);
  color: var(--ca-text-primary);
  border: 1px solid var(--ca-outline-subtle);
}`;
</script>

<div class="col">
  <CodeSnippet title="Users screen" code={svelte} language="svelte" />
  <CodeSnippet title="List state" code={ts} language="typescript" />
  <CodeSnippet title="Stylesheet" code={css} language="css" />
</div>

<style>
  .col { display: flex; flex-direction: column; gap: var(--ca-space-3); width: 100%; }
</style>
