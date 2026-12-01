<script lang="ts">
  import type { Snippet } from 'svelte';
  import { provideSectionHeadingLevel } from '../PageShell/heading-context.js';
  import AuthCard from '../AuthLayout/AuthCard.svelte';
  import AuthLayout from '../AuthLayout/AuthLayout.svelte';

  /**
   * The `auth` recipe of `Screen`: an `AuthLayout` whose panel shows from 840px, with the entity as the card's
   * heading and the actions under the form. Not used on its own.
   */
  interface Props {
    entity?: { title: string; type?: string };
    brand?: { name: string; mark?: string; href?: string };
    /** The panel beside the form (a quote, steps, a picture). */
    panel?: Snippet;
    /** The form. */
    body: Snippet;
    /** The primary action and the secondaries, full width under the form. */
    actions?: Snippet;
  }
  let { entity, brand, panel, body, actions }: Props = $props();
  // The card's title is the page `<h1>`: what the body draws (an empty or error state) starts at `<h2>`.
  provideSectionHeadingLevel();
</script>

<AuthLayout panelHidden="expanded" logoName={brand?.name} logoMark={brand ? (brand.mark ?? brand.name.slice(0, 2).toUpperCase()) : undefined} logoHref={brand?.href} {panel}>
  <AuthCard title={entity?.title} subtitle={entity?.type}>
    {@render body()}
    {#if actions}<div class="ca-screen__auth-actions">{@render actions()}</div>{/if}
  </AuthCard>
</AuthLayout>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    /* Under the form: the primary first, full width, then the secondaries. */
    .ca-screen__auth-actions {
      display: grid;
      gap: var(--ca-space-2);
      margin-block-start: var(--ca-space-4);
    }
}
</style>
