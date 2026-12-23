<script lang="ts">
  import { Flex, IconTile, type IconSource } from '@codeatlasdev/ui';

  // One line of why this is safe, under the form.
  let { icon, text }: { icon: IconSource; text: string } = $props();
</script>

<Flex gap="3" align="center">
  <IconTile {icon} />
  <p>{text}</p>
</Flex>

<style>
  p { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
