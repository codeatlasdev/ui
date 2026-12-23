<script lang="ts">
  import { Button, CopyButton, Flex, IconTile, Stack, toast } from '@codeatlasdev/ui';
  import { Mail } from '@lucide/svelte';
  import { bikesIn, type Hood } from './data';

  interface Props {
    hood: Hood;
    email: string;
    onrejoin: () => void;
    onleave: () => void;
  }
  let { hood, email, onrejoin, onleave }: Props = $props();
  const place = $derived(hood.waiting + 1);

  function leave() {
    onleave();
    toast.show('You left the list', { action: { label: 'Undo', onClick: onrejoin } });
  }
</script>

<Stack gap="4">
  <div class="rove-ticket" role="status">
    <p>Your place in {hood.label}</p>
    <p class="rove-ticket__place">{place}</p>
    <dl>
      <div><dt>Opens</dt><dd>{hood.opens}</dd></div>
      <div><dt>Bikes at launch</dt><dd>{bikesIn(hood)}</dd></div>
      <div><dt>Stations</dt><dd>{hood.stations.length}</dd></div>
    </dl>
  </div>
  <Flex gap="3" align="center">
    <IconTile icon={Mail} />
    <p class="rove-note">We will write to {email} a week before {hood.opens}.</p>
  </Flex>
  <CopyButton value="https://rove.city/join/{hood.value}" label="Copy a link for a neighbour" variant="filled" size="lg" toast="Link copied" />
  <Button variant="ghost" tone="neutral" onclick={leave}>Leave the list</Button>
</Stack>

<style>
  .rove-ticket { padding: var(--ca-space-6); border-radius: var(--ca-radius-xl); background: var(--ca-brand-fill); color: var(--ca-brand-contrast); }
  p, dl, dd { margin: 0; }
  .rove-ticket__place { font-family: var(--ca-font-display); font-size: var(--ca-font-size-display-1); font-weight: var(--ca-font-weight-heading); line-height: var(--ca-line-height-tight); font-variant-numeric: tabular-nums; }
  dl { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--ca-space-3); padding-top: var(--ca-space-4); border-top: var(--ca-border-width) solid color-mix(in oklab, currentColor 35%, transparent); }
  dt { font-size: var(--ca-font-size-caption); }
  dd { font-weight: var(--ca-font-weight-bold); font-variant-numeric: tabular-nums; }
  .rove-note { color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
