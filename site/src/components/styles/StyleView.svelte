<script lang="ts">
  // The whole interactive body of a style page, rendered inside the recipe: the before/after showcase,
  // the live fitting components, apply-to-site. It has no scheme of its own: the island follows the
  // page's (the header toggle), from the first paint, through `:root.dark` in its scoped CSS. The static prose (origin,
  // traits, claims) is Astro HTML passed in as slots so the evidence blocks stay the shared ones.
  import type { Snippet } from 'svelte';

  interface Props {
    /** `data-style` (surface material) of the recipe. */
    material: string;
    children: Snippet;
  }
  let { material, children }: Props = $props();
</script>

<div class="sx-after sx-frame">
  <div class="sx-surface" data-ca-tokens data-ca-look="off" data-style={material}>
    {@render children()}
  </div>
</div>

<style>
  .sx-surface {
    min-block-size: inherit;
    background-image: var(--ca-page-mesh);
    font-family: var(--ca-font-sans);
    color: var(--ca-text-primary);
  }
</style>
