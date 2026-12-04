<script lang="ts">
  // The same table as the docs emit it in 5.0, each cell labelled by its column. Below 600 px of its own width each
  // row becomes a card (`data-reflow`, prose.css). On the docs the wrapper is also a named scroll region.
  import { ROWS } from './table-rows.js';
</script>

<div class="ca-prose tbl">
  <div class="ca-table-wrap" data-reflow>
    <table>
      <thead><tr><th>Flag</th><th>What it does</th></tr></thead>
      <tbody>
        {#each ROWS as [flag, does] (flag)}
          <tr><td data-label="Flag"><code>{flag}</code></td><td data-label="What it does">{does}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .tbl { max-inline-size: 20rem; margin-inline: auto; }
</style>
