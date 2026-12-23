<script lang="ts">
  // One bean, half way through the roast: the S of its crease splits the dark side from the orange one.
  let { size = 28 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
  <g transform="rotate(32 16 16)">
    <path class="roasted" d="M14.6 2.1C8.4 2.8 4.5 8.8 4.5 16s3.900 13.200 10.100 13.900C11 25 11.500 20.500 14.200 17.200C17.800 12.800 18.300 7.700 14.600 2.100Z" />
    <path class="raw" d="M17.800 2.100C23.800 2.900 27.500 8.800 27.500 16s-3.900 13.200-10.100 13.900C14.200 25.500 14.400 22 16.800 19C21 13.800 21.300 8 17.800 2.100Z" />
  </g>
</svg>

<style>
  svg { flex-shrink: 0; }
  .roasted { fill: var(--ca-text-primary); }
  .raw { fill: var(--ca-brand-main); }
</style>
