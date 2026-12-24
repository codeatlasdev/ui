<script lang="ts">
  /**
   * VideoAutoPause: pauses the `VideoPlayer` it is in once less than a quarter of it is on screen; a
   * picture-in-picture window plays on. A child of the player:
   *
   *   <VideoPlayer {src}><VideoAutoPause /></VideoPlayer>
   */
  function watch(node: HTMLElement) {
    const player = node.closest('.ca-video');
    if (!player) return;
    const io = new IntersectionObserver(
      (entries) => {
        const video = player.querySelector('video');
        if (entries.at(-1)?.isIntersecting || !video || document.pictureInPictureElement === video) return;
        video.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(player);
    return () => io.disconnect();
  }
</script>

<span hidden {@attach watch}></span>
