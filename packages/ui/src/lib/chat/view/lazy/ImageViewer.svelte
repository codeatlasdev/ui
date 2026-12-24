<script lang="ts">
  import Lightbox from '../../../components/Lightbox/Lightbox.svelte';

  /** A sent picture, large. */
  let { src, alt, onclose }: { src: string; alt: string; onclose: () => void } = $props();
</script>

<Lightbox open {src} {alt} {onclose} />
