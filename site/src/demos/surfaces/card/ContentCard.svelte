<script lang="ts">
  import { Card } from '@codeatlasdev/ui';
</script>

<Card class="content-card">
  <div class="body">
    <p class="eyebrow">Featured</p>
    <h3>Surface materials</h3>
    <p class="text">
      Five depth tiers for every surface, drawn by the theme: solid by default, frosted or glass on request.
    </p>
    <a href="/docs/foundation/materials/">Explore materials →</a>
  </div>
</Card>

<style>
  :global(.content-card) { --demo-max-width: 360px; max-width: var(--demo-max-width); width: 100%; }
  .body { display: flex; flex-direction: column; gap: var(--ca-space-2); }
  .eyebrow {
    margin: 0;
    font-size: var(--ca-font-size-caption);
    font-weight: var(--ca-font-weight-semibold);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ca-brand-text);
  }
  h3 { margin: 0; font-size: var(--ca-font-size-h5); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .text { margin: 0; font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); line-height: var(--ca-line-height-relaxed); }
  a { font-size: var(--ca-font-size-body2); font-weight: var(--ca-font-weight-medium); color: var(--ca-brand-text); text-decoration: none; }
  a:hover { text-decoration: underline; }
</style>
