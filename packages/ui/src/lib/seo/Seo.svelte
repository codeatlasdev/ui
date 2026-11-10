<script lang="ts">
  import { DEV } from 'esm-env';
  import { type SeoProps, seoTags } from './tags.js';

  let props: SeoProps = $props();

  let seo = $derived(seoTags(props));

  $effect(() => {
    const lang = props.lang;
    if (lang && document.documentElement.lang !== lang) document.documentElement.lang = lang;
  });

  $effect(() => {
    if (DEV && seo.indexable && !props.canonical)
      console.warn(
        `[ca-ui] <Seo> "${props.title}": no canonical URL on an indexable page. Duplicate URLs (query strings, trailing slashes) will compete in search. Pass canonical or noindex.`
      );
  });
</script>

<svelte:head>
  <title>{seo.title}</title>
  {#each seo.tags as t, i (i)}
    {#if t.tag === 'meta'}<meta {...t.attrs} />{:else}<link {...t.attrs} />{/if}
  {/each}
  {#if seo.jsonLd}{@html `<script type="application/ld+json">${seo.jsonLd}</script>`}{/if}
</svelte:head>
