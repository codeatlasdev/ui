<script lang="ts">
  import { Image } from '@codeatlasdev/ui';

  // A drawn landscape, inlined so the demo needs no asset: the two files differ only in size.
  const scene = (w: number, h: number) =>
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 400 225'><rect width='400' height='225' fill='#9cc4ee'/><circle cx='310' cy='62' r='26' fill='#ffd36b'/><path d='M0 170 110 70l90 85 60-45 140 90v25H0z' fill='#3d6b57'/><path d='M0 190q100-30 210 0t190-8v43H0z' fill='#24473a'/></svg>`
    );
  const small = scene(400, 225);
  const large = scene(800, 450);
</script>

<figure class="frame">
  <Image
    src={large}
    srcset={`${small} 400w, ${large} 800w`}
    sizes="(min-width: 768px) 420px, 100vw"
    alt="Two renditions of the same 16 by 9 picture"
    width={800}
    height={450}
  />
  <figcaption>Ridge trail, 12 km. One picture, two files: the browser takes the one that fits.</figcaption>
</figure>

<style>
  .frame { --frame-max-width: 420px; max-width: var(--frame-max-width); margin: 0; }
  figcaption { margin-block-start: var(--ca-space-2); font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
</style>
