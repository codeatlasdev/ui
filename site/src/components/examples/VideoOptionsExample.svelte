<script lang="ts">
  import { VideoPlayer } from '@codeatlasdev/ui/media';
  import { VideoAutoPause, VideoCover, VideoShortcuts } from '@codeatlasdev/ui/media/extras';
</script>

<div class="box">
  <VideoPlayer src="/demo/clip.mp4" title="Setup guide">
    <VideoCover title="Setup guide" />
    <VideoShortcuts />
    <VideoAutoPause />
  </VideoPlayer>
</div>

<style>
  .box { width: 100%; max-width: var(--ca-breakpoint-sm, 30rem); }
</style>
