<script lang="ts">
  // A reference on the docs kit. One route holds every page: the hash says which, so links, search and Back work.
  import {
    Callout,
    CodeTabs,
    DocsShell,
    MethodBadge,
    type DocsNavGroup,
    type DocsSearchEntry,
  } from '@codeatlasdev/ui';
  import { onMount } from 'svelte';
  import Mark from './Mark.svelte';
  import { curl, hrefOf, node, PAGES } from './pages';

  let { pathname }: { pathname: string } = $props();

  const entries = Object.entries(PAGES);
  let id = $state('');
  const page = $derived(PAGES[id]);
  const path = $derived(id ? `${pathname}#${id}` : pathname);

  // A hash that names a heading of the page is a jump inside it, not another page.
  function follow() {
    const next = location.hash.slice(1);
    if (next !== id && Object.hasOwn(PAGES, next)) {
      id = next;
      scrollTo(0, 0);
    }
  }
  onMount(follow);

  const groups: DocsNavGroup[] = (['Start here', 'Messages'] as const).map((label) => ({
    label,
    items: entries
      .filter(([, p]) => p.group === label)
      .map(([key, p]) => ({ href: hrefOf(key), title: p.title, ...(p.method ? { badge: p.method } : {}) })),
  }));

  const index: DocsSearchEntry[] = entries.map(([key, p]) => ({
    href: hrefOf(key),
    title: p.title,
    section: p.group,
    description: p.intro,
    headings: [],
    text: `${p.method ?? ''} ${p.path ?? ''} ${p.fields.map((f) => f.name).join(' ')} ${p.tip}`,
  }));

  const headings = $derived([
    ...(page.path ? [{ id: 'endpoint', text: 'Endpoint', depth: 2 as const }] : []),
    { id: 'fields', text: 'Fields', depth: 2 as const },
    ...(page.method ? [{ id: 'example', text: 'Example', depth: 2 as const }] : []),
  ]);
</script>

<svelte:window onhashchange={follow} />

<DocsShell
  sections={[{ id: 'api', label: 'API reference', href: '/templates/docs/' }]}
  active="api"
  {groups}
  pathname={path}
  {headings}
  searchIndex={index}
  brandHref="/templates/"
  onnavigate={(href) => location.assign(href)}
>
  {#snippet brand()}<Mark /> Wren{/snippet}

  <article class="doc">
    {#if page.method}<MethodBadge method={page.method} />{/if}
    <h1>{page.title}</h1>
    <div class="ca-prose">
      <p>{page.intro}</p>
      {#if page.path}
        <h2 id="endpoint">Endpoint</h2>
        <p><code>{page.method} {page.path}</code></p>
      {/if}
      <h2 id="fields">Fields</h2>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="ca-table-wrap" tabindex="0" role="region" aria-label="Fields">
        <table>
          <thead><tr><th>Name</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
          <tbody>
            {#each page.fields as f (f.name)}
              <tr><td><code>{f.name}</code></td><td>{f.type}</td><td>{f.required ? 'Yes' : 'No'}</td><td>{f.note}</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if page.method}
        <h2 id="example">Example</h2>
        {#key id}<CodeTabs tabs={[{ label: 'cURL', code: curl(page) }, { label: 'Node.js', code: node(page) }]} />{/key}
      {/if}
      <Callout type="tip">{page.tip}</Callout>
    </div>
  </article>
</DocsShell>

<style>
  .doc {
    max-width: 46rem;
    margin: 0 auto;
    padding: var(--ca-space-10) max(var(--ca-space-5), env(safe-area-inset-left, 0px)) var(--ca-space-16);
  }

  .doc h1 {
    margin: var(--ca-space-3) 0 var(--ca-space-4);
    font-size: var(--ca-font-size-h1);
    letter-spacing: var(--ca-heading-tracking);
    color: var(--ca-text-primary);
  }

  /* A reference is read, code and all: the prose size for inline code is below the floor in a table. */
  .doc :global(code) {
    font-size: var(--ca-font-size-body2);
  }
</style>
