<script lang="ts">
  import Wide from './Wide.svelte';
</script>

<!-- A 360px slot: the list reads its own width and stacks, and the filters collect in one sheet (`mode="apply"`),
     which is what a phone gets by default. -->
<div class="admin-phone">
  <Wide mode="apply" />
</div>

<style>
  .admin-phone { inline-size: min(100%, 22.5rem); margin-inline: auto; }
</style>
