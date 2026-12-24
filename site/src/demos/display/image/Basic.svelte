<script lang="ts">
  import { Image } from '@codeatlasdev/ui';

  // A 4:3 picture, inlined so the demo needs no asset.
  const src =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'><rect width='800' height='600' fill='#f6c99f'/><circle cx='560' cy='210' r='80' fill='#fff3d6'/><path d='M0 400Q200 220 420 400T800 370V600H0Z' fill='#7a9e86'/><path d='M0 500Q260 370 520 500T800 480V600H0Z' fill='#3f6355'/></svg>`
    );
</script>

<div class="frame">
  <Image {src} alt="Hills at sunset" width={800} height={600} />
</div>

<style>
  .frame { --frame-max-width: 360px; max-width: var(--frame-max-width); margin-inline: auto; }
</style>
