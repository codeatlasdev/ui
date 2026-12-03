<script lang="ts">
  import { Card, Checkbox } from '@codeatlasdev/ui';
</script>

<Card title="Trending topics" headingLevel={3} gap="sm" class="stacked">
  <Checkbox label="Hacker News" />
  <Checkbox label="Product Hunt" />
  <Checkbox label="Lobsters" />
</Card>

<style>
  :global(.stacked) { --demo-max-width: 320px; max-width: var(--demo-max-width); width: 100%; }
</style>
