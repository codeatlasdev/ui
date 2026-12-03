<script lang="ts">
  // The hero's visual is the product itself: a finished page of the gallery, live, at desktop width and
  // scaled into the frame. No mock, no imagery: the same page an AI is pointed at. It follows the site's
  // one scheme (the header toggle), and is a picture, not a second page to tab through (PageThumb).
  import { colorScheme } from '@codeatlasdev/ui';
  import PageThumb from '../gallery/PageThumb.svelte';

  interface Props {
    route: string;
    title: string;
    /** Gallery link of the page. */
    href: string;
  }
  let { route, title, href }: Props = $props();

  // Server and first frame render light; the real scheme is known after mount.
  let scheme = $state<'light' | 'dark'>('light');
  $effect(() => {
    scheme = colorScheme.isDark ? 'dark' : 'light';
  });
</script>

<figure class="hpage">
  <a class="hpage__frame" {href} aria-label="{title}: open it in the gallery">
    {#key scheme}<PageThumb {route} {title} {scheme} />{/key}
  </a>
  <figcaption class="hpage__caption">
    <span>{title}</span>
    <span class="hpage__live">a page of the gallery, running</span>
  </figcaption>
</figure>

<style>
  .hpage {
    margin: 0;
    display: grid;
    gap: var(--ca-space-3);
    min-inline-size: 0;
  }
  .hpage__frame {
    display: block;
    aspect-ratio: 16 / 10;
    max-block-size: calc(var(--ca-vh) - var(--ca-docs-header-h) - var(--ca-space-16) - var(--ca-space-8));
    overflow: hidden;
    border-radius: var(--ca-radius-lg);
    box-shadow:
      0 0 0 var(--ca-border-width) var(--ca-outline-default),
      0 var(--ca-space-6) var(--ca-space-16) calc(var(--ca-space-6) * -1) color-mix(in oklab, var(--ca-text-primary) 28%, transparent);
    transition: transform var(--ca-duration-base) var(--ca-ease-standard);
  }
  .hpage__frame:hover {
    transform: translateY(calc(var(--ca-space-1) * -1));
  }
  .hpage__frame:focus-visible {
    outline: 2px solid var(--ca-focus-ring);
    outline-offset: 3px;
  }
  @media (prefers-reduced-motion: reduce) {
    .hpage__frame {
      transition: none;
    }
    .hpage__frame:hover {
      transform: none;
    }
  }
  .hpage__caption {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ca-space-1) var(--ca-space-3);
    font-size: var(--ca-font-size-body2);
    color: var(--ca-text-primary);
  }
  .hpage__live {
    color: var(--ca-text-secondary);
  }
</style>
