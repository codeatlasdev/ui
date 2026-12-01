<script lang="ts">
  import { DEV } from 'esm-env';
  import type { HTMLImgAttributes } from 'svelte/elements';
  import {
    IMAGE_WIDTHS,
    imageSrcset,
    imageVariantUrl,
    placeholderBackground,
    type ImageFormat,
    type ImageVariantUrl,
  } from '../../utils/image.js';

  /**
   * Image — zero layout shift, lazy by default.
   *
   * `width` and `height` are required: the browser reserves the aspect ratio before the
   * file arrives (no CLS). `alt` is required; a decorative image passes `decorative`.
   * `priority` is for the single above-the-fold image (LCP): eager load, high fetch
   * priority and a <link rel="preload"> in <head>.
   *
   * <Image src="/hero.avif" alt="Dashboard overview" width={1200} height={630} priority />
   * <Image src="/dots.svg" alt="" decorative width={64} height={64} />
   * <Image src="/a.jpg" srcset="/a-480.jpg 480w, /a-960.jpg 960w" sizes="(min-width: 768px) 50vw, 100vw"
   *        alt="Team" width={960} height={640} />
   *
   * `ratio` crops the image to a box of that width / height (`16 / 9`, `1`): a card cover or an avatar
   * grid. `fit` chooses `cover` (default, crops) or `contain` (letterboxes). Without `ratio` the
   * `width` / `height` attributes keep the picture's own ratio. For video or embeds use `AspectRatio`.
   *
   * <Image src="/a.jpg" alt="Team" width={960} height={640} ratio={16 / 9} />
   *
   * `formats` renders a <picture>: one <source> per format (AVIF, WebP) with a `srcset` generated from `widths`
   * (320, 640 and 960 by default), and the <img> as the fallback in the file's own format. The files are named
   * `<name>-<width>.<format>` (`/hero-640.avif`); `variant` builds another naming (a CDN query). Making the files
   * is the build's job (sharp, an image CDN, or @sveltejs/enhanced-img: see the Performance guide).
   * `placeholder` (a colour or an image URL, such as a tiny blurred data URL) paints the box until the file
   * arrives. The box keeps its ratio from `width` / `height`, so nothing moves when the picture lands.
   *
   * <Image src="/hero.jpg" alt="Dashboard" width={960} height={540} formats={['avif', 'webp']} sizes="100vw" placeholder="#cfd8e3" />
   */
  interface Props
    extends Omit<HTMLImgAttributes, 'src' | 'alt' | 'width' | 'height' | 'class' | 'loading' | 'decoding' | 'fetchpriority'> {
    src: string;
    /** Describes the image. Use `decorative` instead of an empty string. */
    alt: string;
    /** Intrinsic width in pixels. Together with `height` it fixes the aspect ratio (zero CLS). */
    width: number;
    /** Intrinsic height in pixels. */
    height: number;
    /** Marks the image as decoration: renders `alt=""` and hides it from assistive tech. */
    decorative?: boolean;
    /** Above-the-fold (LCP) image: eager, `fetchpriority="high"` and a preload link in <head>. */
    priority?: boolean;
    /** Crop the image to a box of this width / height (`16 / 9`, `1`). Unset: the picture keeps its own ratio. */
    ratio?: number;
    /** How the picture fills the `ratio` box: `cover` crops, `contain` letterboxes. @default 'cover' */
    fit?: 'cover' | 'contain';
    /** Modern formats to offer as `<source>`s, most efficient first. Renders a `<picture>`. */
    formats?: ImageFormat[];
    /** Widths to generate a `srcset` for (the files must exist). With `formats` or `widths`, an unset `srcset` is generated. @default [320, 640, 960] */
    widths?: number[];
    /** Builds the URL of one resized file. @default `/hero.jpg` at 640 in avif is `/hero-640.avif` */
    variant?: ImageVariantUrl;
    /** Painted while the file loads: a CSS colour, or an image URL (a tiny blurred `data:` URL). Never shifts the layout. */
    placeholder?: string;
    /** Overrides the default (`lazy`, or `eager` with `priority`). */
    loading?: 'lazy' | 'eager';
    /** @default 'async' */
    decoding?: 'async' | 'sync' | 'auto';
    class?: string;
  }

  let {
    src,
    alt,
    width,
    height,
    decorative = false,
    priority = false,
    ratio,
    fit = 'cover',
    loading,
    decoding = 'async',
    srcset,
    sizes,
    formats,
    widths,
    variant = imageVariantUrl,
    placeholder,
    class: className = '',
    onload,
    ...rest
  }: Props = $props();

  let el = $state<HTMLImageElement>();
  let loaded = $state(false);

  // A file that finished before hydration never fires `load` here: read it from the element.
  $effect(() => {
    if (el?.complete && el.naturalWidth > 0) loaded = true;
  });

  const generate = $derived(Boolean(formats?.length || widths));
  const sizesList = $derived(widths ?? IMAGE_WIDTHS);
  const imgSrcset = $derived(srcset ?? (generate ? imageSrcset(src, sizesList, undefined, variant) : undefined));
  const sources = $derived(
    (formats ?? []).map((f) => ({ type: `image/${f}`, srcset: imageSrcset(src, sizesList, f, variant) }))
  );

  // esm-env resolves DEV per bundler condition; production builds drop the block.
  if (DEV) {
    $effect(() => {
      const where = `<Image src="${src}">`;
      if (!(width > 0) || !(height > 0))
        console.warn(`[ca-ui] ${where}: width and height are required to reserve space and avoid layout shift.`);
      if (alt === '' && !decorative)
        console.warn(`[ca-ui] ${where}: alt="" hides the image from screen readers. Describe it, or pass \`decorative\` if it carries no meaning.`);
      if (decorative && alt !== '')
        console.warn(`[ca-ui] ${where}: \`decorative\` ignores alt="${alt}". Drop one of them.`);
    });
  }
</script>

<svelte:head>
  {#if priority}
    <link
      rel="preload"
      as="image"
      href={src}
      type={sources[0]?.type}
      imagesrcset={sources[0]?.srcset ?? imgSrcset}
      imagesizes={sizes}
      fetchpriority="high"
    />
  {/if}
</svelte:head>

{#snippet picture()}
  <img
    {...rest}
    bind:this={el}
    {src}
    srcset={imgSrcset}
    {sizes}
    {width}
    {height}
    alt={decorative ? '' : alt}
    aria-hidden={decorative ? 'true' : undefined}
    loading={loading ?? (priority ? 'eager' : 'lazy')}
    fetchpriority={priority ? 'high' : undefined}
    {decoding}
    class={['ca-image', ratio && 'ca-image--ratio', ratio && `ca-image--${fit}`, className]}
    data-placeholder={placeholder ? '' : undefined}
    data-loaded={placeholder && loaded ? '' : undefined}
    style:--ca-aspect={ratio && ratio > 0 ? ratio : undefined}
    style:--ca-image-placeholder={placeholder ? placeholderBackground(placeholder) : undefined}
    onload={(e) => {
      loaded = true;
      onload?.(e);
    }}
  />
{/snippet}

{#if sources.length}
  <picture class="ca-image-picture">
    {#each sources as s (s.type)}
      <source type={s.type} srcset={s.srcset} {sizes} />
    {/each}
    {@render picture()}
  </picture>
{:else}
  {@render picture()}
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    :global(.ca-image) {
      display: block;
      max-width: 100%;
      /* width/height attributes give the aspect ratio; height:auto keeps it when max-width shrinks the box. */
      height: auto;
    }
    /* `ratio`: the box is cut to the ratio and the picture fills it; `width` stays the caller's. */
    :global(.ca-image--ratio) {
      width: 100%;
      aspect-ratio: var(--ca-aspect);
    }
    /* A <picture> has no box of its own: the <img> keeps being the block that holds the ratio. */
    :global(.ca-image-picture) { display: contents; }
    /* The placeholder paints the reserved box until the file is decoded, then gives way to it. */
    :global(.ca-image[data-placeholder]:not([data-loaded])) { background: var(--ca-image-placeholder); }
    :global(.ca-image--cover) { object-fit: cover; }
    :global(.ca-image--contain) { object-fit: contain; }
}
</style>
