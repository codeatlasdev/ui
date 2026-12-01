<script lang="ts">
  import { EMPTY_SCENES, EmptyScene } from '@codeatlasdev/ui';
</script>

<ul class="grid">
  {#each EMPTY_SCENES as name (name)}
    <li>
      <div class="scene"><EmptyScene {name} /></div>
      <code>{name}</code>
    </li>
  {/each}
</ul>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: var(--ca-space-4); margin: 0; padding: 0; list-style: none; }
  li { display: grid; justify-items: center; gap: var(--ca-space-2); padding: var(--ca-space-3); border-radius: var(--ca-radius-md); background: var(--ca-surface-sunken); }
  .scene { inline-size: calc(var(--ca-space-unit) * 24); }
  code { font-size: var(--ca-font-size-caption); color: var(--ca-text-secondary); }
</style>
