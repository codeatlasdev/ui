<script lang="ts">
  import { ThemeToggle } from '@codeatlasdev/ui';
</script>

<div class="row">
  <span><strong>Appearance</strong> Switch between light and dark.</span>
  <ThemeToggle />
</div>

<style>
  .row { display: flex; align-items: center; justify-content: space-between; gap: var(--ca-space-4); max-inline-size: 24rem; margin-inline: auto; }
  span { color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  strong { display: block; color: var(--ca-text-primary); }
</style>
