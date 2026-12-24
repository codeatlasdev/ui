<script lang="ts">
  import { Popover, Button, Stack } from '@codeatlasdev/ui';
</script>

<div class="order">
  <span><strong>Order 4821</strong> Ready since Monday</span>
  <Popover>
    {#snippet triggerChild(props)}<Button {...props}>Open popover</Button>{/snippet}
    <Stack gap="3">
      <p class="text">Tell Priya that the pannier is ready to pick up?</p>
      <Button size="sm" variant="filled">Send message</Button>
    </Stack>
  </Popover>
</div>

<style>
  .order { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ca-space-3); inline-size: 100%; max-inline-size: 28rem; margin-inline: auto; }
  span { color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
  strong { display: block; color: var(--ca-text-primary); }
  .text { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
