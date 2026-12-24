<script lang="ts">
  import { LiquidGlass, GLASS_OPTICS } from '@codeatlasdev/ui';
  import { Sparkline } from '@codeatlasdev/ui/charts';

  const sales = [31, 44, 38, 52, 47, 68, 61, 79, 72, 90, 84, 96];
</script>

<div class="scene">
  <p class="headline">Spring sale</p>
  <Sparkline data={sales} variant="bar" height="9rem" label="Sales by week" />
  <div class="pane">
    <LiquidGlass optics={GLASS_OPTICS.regular} />
    <p class="title">$18,420 this week</p>
    <p>The chart behind bends through the glass.</p>
  </div>
</div>

<style>
  .scene {
    position: relative;
    inline-size: 100%;
    max-inline-size: 28rem;
    padding: var(--ca-space-5);
    border-radius: var(--ca-radius-lg);
    background: linear-gradient(135deg, var(--ca-brand-main), var(--ca-semantic-info));
    color: var(--ca-brand-contrast);
    overflow: hidden;
  }
  .headline { margin: 0 0 var(--ca-space-3); font-size: var(--ca-font-size-h2); font-weight: var(--ca-font-weight-bold); line-height: var(--ca-line-height-tight); }
  .pane {
    position: relative;
    margin-block-start: calc(var(--ca-space-12) * -1);
    padding: var(--ca-space-4) var(--ca-space-5);
    border-radius: var(--ca-radius-lg);
    /* A tint under the text, so it reads over any bar. */
    background: color-mix(in oklab, var(--ca-surface-raised) 65%, transparent);
    color: var(--ca-text-primary);
    overflow: hidden;
  }
  .pane p { position: relative; margin: 0; font-size: var(--ca-font-size-body2); }
  .pane .title { font-size: var(--ca-font-size-h5); font-weight: var(--ca-font-weight-semibold); }
</style>
