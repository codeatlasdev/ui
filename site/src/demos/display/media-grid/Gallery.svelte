<script lang="ts">
  import { MediaGrid, type MediaGridItem } from '@codeatlasdev/ui';

  // Inline SVG data URLs keep the demo offline and deterministic.
  const art = (hue: number, sun: number) =>
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><rect width="480" height="480" fill="hsl(${hue} 60% 78%)"/><circle cx="330" cy="${sun}" r="52" fill="white" opacity=".85"/><path d="M0 310Q130 190 260 310T480 290V480H0Z" fill="hsl(${hue} 32% 50%)"/><path d="M0 400Q160 300 320 390T480 380V480H0Z" fill="hsl(${hue} 36% 32%)"/></svg>`
    )}`;

  const items: MediaGridItem[] = [
    { src: art(205, 130), alt: 'Beach' },
    { type: 'video', src: '', thumb: art(140, 110), alt: 'Clip', duration: '0:12' },
    { type: 'document', src: '#', title: 'invoice-0412.pdf', size: '84 KB' },
    { src: art(300, 190), alt: 'Dinner' },
    { src: art(25, 170), alt: 'Market', caption: 'Saturday market' },
    { src: art(45, 150), alt: 'Sunset' },
  ];
</script>

<div class="box"><MediaGrid {items} maxVisible={4} /></div>

<style>
  .box { max-inline-size: 24rem; margin-inline: auto; }
</style>
