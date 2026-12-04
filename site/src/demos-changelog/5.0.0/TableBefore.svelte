<script lang="ts">
  // A Markdown table as the docs emitted it in 4.x: a bare table in a phone-width column.
  import { ROWS } from './table-rows.js';
</script>

<div class="ca-prose tbl">
  <table>
    <thead><tr><th>Flag</th><th>What it does</th></tr></thead>
    <tbody>
      {#each ROWS as [flag, does] (flag)}<tr><td><code>{flag}</code></td><td>{does}</td></tr>{/each}
    </tbody>
  </table>
</div>

<style>
  .tbl { max-inline-size: 20rem; margin-inline: auto; }
</style>
