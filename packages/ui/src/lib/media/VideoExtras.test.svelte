<script lang="ts">
  import { VideoAutoPause, VideoCover, VideoShortcuts } from './extras/index.js';
  import VideoPlayer from './VideoPlayer.svelte';

  let { title, away = false }: { title?: string; away?: boolean } = $props();
</script>

<VideoPlayer src="/a.mp4" {title}>
  {#if title}<VideoCover {title} />{/if}
  <VideoShortcuts />
  {#if away}<VideoAutoPause />{/if}
</VideoPlayer>
