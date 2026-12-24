<script lang="ts">
  import { IconButton, MediaGrid, type MediaGridItem } from '@codeatlasdev/ui';
  import { Trash2 } from '@lucide/svelte';

  const art = (hue: number) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="hsl(${hue} 50% 75%)"/><path d="M0 210Q90 120 170 210T320 190V320H0Z" fill="hsl(${hue} 32% 42%)"/></svg>`)}`;
  let items = $state<MediaGridItem[]>([
    { src: art(205), alt: 'Roof', caption: 'North side of the roof', meta: 'Ana, 09:12' },
    { src: art(30), alt: 'Meter', caption: 'Meter reading', meta: 'Bruno, 10:40' },
  ]);
</script>

<div class="box">
  <MediaGrid {items} caption="below">
    {#snippet actions(item, i)}
      <IconButton variant="ghost" size="sm" aria-label="Remove {item.alt}" onclick={() => (items = items.filter((_, at) => at !== i))}><Trash2 size={16} /></IconButton>
    {/snippet}
  </MediaGrid>
</div>

<style>
  .box { width: 100%; max-width: var(--ca-breakpoint-sm, 24rem); }
</style>
