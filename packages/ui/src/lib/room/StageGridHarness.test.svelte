<script lang="ts">
  import StageGrid from './StageGrid.svelte';
  import StageTile from './StageTile.svelte';

  interface P { id: string; name: string; speaking?: boolean; muted?: boolean }
  interface Props {
    tiles: P[];
    width?: number;
    height?: number;
    layout?: 'gallery' | 'spotlight' | 'sidebar';
    focusKey?: string;
    maxTiles?: number;
    minTileWidth?: number;
    stable?: boolean;
    aspect?: string;
    fullscreenKey?: string | null;
    onfocuschange?: (key: string | undefined) => void;
  }
  let { tiles, width = 800, height = 450, focusKey = $bindable(), ...rest }: Props = $props();
</script>

<div id="box" style="width:{width}px;height:{height}px">
  <StageGrid {tiles} bind:focusKey {...rest}>
    {#snippet tile(t, info)}
      <StageTile name={t.name} speaking={t.speaking} muted={t.muted} data-size={info.size} />
    {/snippet}
  </StageGrid>
</div>
