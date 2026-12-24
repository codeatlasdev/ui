<script lang="ts">
  import { AspectRatio } from '@codeatlasdev/ui';
</script>

<div class="frame">
  <AspectRatio ratio={16 / 9}>
    <svg class="slot" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Hills at sunset">
      <rect width="160" height="90" fill="#f6c99f" />
      <circle cx="112" cy="36" r="14" fill="#fff3d6" />
      <path d="M0 62 Q40 34 82 62 T160 56 V90 H0Z" fill="#7a9e86" />
      <path d="M0 78 Q52 56 104 76 T160 74 V90 H0Z" fill="#3f6355" />
    </svg>
  </AspectRatio>
</div>

<style>
  .frame { max-width: 28rem; border-radius: var(--ca-radius-md); overflow: hidden; }
  .slot { display: block; inline-size: 100%; block-size: 100%; }
</style>
