<script lang="ts">
  import { Card, Flex, Skeleton, Stack } from '@codeatlasdev/ui';
</script>

<Stack gap="3">
  {#each [0, 1, 2] as row (row)}
    <Card p="4" full>
      <Flex gap="4" align="start">
        <Skeleton variant="circular" width="48px" height="48px" />
        <div class="lines">
          <Skeleton height="16px" width="40%" />
          <Skeleton height="13px" width="90%" />
          <Skeleton height="13px" width="65%" />
        </div>
      </Flex>
    </Card>
  {/each}
</Stack>

<style>
  .lines { display: grid; flex: 1; gap: var(--ca-space-2); }
</style>
