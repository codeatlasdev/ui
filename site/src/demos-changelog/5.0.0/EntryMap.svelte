<script lang="ts">
  // Every new code entry of 5.0, grouped by what it is for. The size beside each is the gzip ceiling that
  // `packages/ui/size-limit.json` holds it to (a build fails above it, and a ceiling only goes down), not a
  // measurement taken here. "own code" means Svelte and peer libraries are left out of the count.
  import { SegmentedControl } from '@codeatlasdev/ui';

  type Entry = { path: string; what: string; kb?: number; own?: boolean };
  const GROUPS: { id: string; title: string; entries: Entry[] }[] = [
    {
      id: 'build',
      title: 'Build and edit',
      entries: [
        { path: './canvas', what: 'Canvas, pan and zoom, history, JSON Canvas import and export', kb: 20.6, own: true },
        { path: './canvas/flow', what: 'FlowEditor, typed blocks and connection checks', kb: 8.3, own: true },
        { path: './canvas/board', what: 'Whiteboard and its shape layer', kb: 7.8, own: true },
        { path: './canvas/layout', what: 'Layered, dagre and elk layouts, in a worker', kb: 2.8 },
        { path: './canvas/export', what: 'SVG and PNG export of a canvas', kb: 4.0 },
        { path: './canvas/yjs', what: 'Live collaboration and remote cursors over Yjs', kb: 2.1, own: true },
        { path: './editor', what: 'RichTextEditor with variables, EmailBuilder by blocks', kb: 113.6 },
        { path: './content', what: 'BlockEditor, BlockRenderer, version diff, blocks to PDF', kb: 104.1 },
        { path: './markdown', what: 'Safe Markdown, trusted HtmlContent, streaming' },
      ],
    },
    {
      id: 'app',
      title: 'Installed and offline apps',
      entries: [
        { path: './pwa', what: 'Install rules, install guide, in-app browser escape', kb: 1.9 },
        { path: './offline', what: 'Connection status, outbox queue, SSE and push flows', kb: 45.8 },
        { path: './offline/worker', what: 'App service worker and push worker', kb: 1.9 },
        { path: './state', what: 'persisted() with versions and tab sync, defineStore', kb: 3.4, own: true },
        { path: './resource', what: 'createResource: abortable, reloadable loads', kb: 0.6, own: true },
        { path: './brand', what: 'defineBrand: logo, favicon and icons from one definition', kb: 1.7 },
        { path: './window', what: 'Title row, caption buttons and app menu for desktop shells', kb: 53.8 },
      ],
    },
    {
      id: 'product',
      title: 'Product pieces',
      entries: [
        { path: './commerce', what: 'ProductCard, QtyStepper, PriceTiers, CartSummary', kb: 40.8 },
        { path: './qr', what: 'QR codes as SVG or data URL', kb: 33.0 },
        { path: './pdf', what: 'A PDF from an element or a page plan', kb: 1.4 },
        { path: './print', what: 'ZPL label rasterizer for thermal printers', kb: 2.7 },
        { path: './calendar', what: 'EventCalendar', kb: 56.5 },
        { path: './social', what: 'Stories rail and viewer', kb: 51.3 },
        { path: './room', what: 'Call stage grid, tiles and controls', kb: 40.8 },
        { path: './media', what: 'VideoPlayer, captions, screen capture', kb: 58.8 },
        { path: './scene', what: 'A host for WebGL scenes with fallbacks', kb: 30.8 },
        { path: './consent', what: 'OAuth consent screen and permission list', kb: 43.5 },
        { path: './feedback', what: 'Report a problem with a redacted screenshot', kb: 63.9 },
        { path: './analytics', what: 'Events contract with consent denied by default', kb: 1.4 },
        { path: './agent', what: 'Tools for in-page agents (WebMCP)', kb: 0.4 },
      ],
    },
    {
      id: 'motion',
      title: 'Motion, maps and the web',
      entries: [
        { path: './motion', what: 'reveal, stagger, AnimatedNumber, celebrate, view transitions', kb: 4.8, own: true },
        { path: './map/interact', what: 'Pick on the map, draw polygons', kb: 36.3 },
        { path: './map/layers', what: 'Hexagon, Voronoi, heat and trips layers', kb: 24.2 },
        { path: './static', what: 'Zero-JS site header, nav and video facades', kb: 6.8 },
        { path: './seo/aeo', what: 'llms.txt files and their routes', kb: 1.3 },
        { path: './seo/feeds', what: 'Sitemaps, merchant feed, IndexNow', kb: 2.8 },
        { path: './seo/og', what: 'Social cards rendered from a template', kb: 1.1 },
      ],
    },
    {
      id: 'checks',
      title: 'Checks and utilities',
      entries: [
        { path: './rules', what: 'The registry: rules, getRule, explain', kb: 19.2 },
        { path: './testing/detectors', what: 'detect(): 21 checks on any rendered page', kb: 8.8 },
        { path: './testing/detectors/page', what: '13 checks that drive the page: zoom, spacing, reflow', kb: 13.2 },
        { path: './testing/audit', what: 'The release audit as a package', kb: 6.0 },
        { path: './testing/audit/node', what: 'The release audit for Node runners', kb: 5.1 },
        { path: './utils/format', what: 'Money, numbers, dates and phones in pt-BR and en', kb: 2.7 },
        { path: './utils/money', what: 'Integer cents with bigint: sums, splits, basis points', kb: 1.2 },
        { path: './utils/app-badge', what: 'One helper for the app icon badge' },
      ],
    },
  ];

  let group = $state('build');
  const current = $derived(GROUPS.find((g) => g.id === group) ?? GROUPS[0]);
  const max = $derived(Math.max(...current.entries.map((e) => e.kb ?? 0)));
</script>

<div class="em">
  <SegmentedControl
    size="sm"
    aria-label="Kind of entry"
    bind:value={group}
    items={GROUPS.map((g) => ({ value: g.id, label: `${g.title} (${g.entries.length})` }))}
  />
  <table class="em__table">
    <caption class="ca-sr-only">{current.title}: new entries, what each exports and its gzip ceiling</caption>
    <thead><tr><th scope="col">Import</th><th scope="col">What it brings</th><th scope="col">gzip ceiling</th></tr></thead>
    <tbody>
      {#each current.entries as e (e.path)}
        <tr>
          <th scope="row"><code>@codeatlasdev/ui{e.path.slice(1)}</code></th>
          <td>{e.what}</td>
          <td class="em__size">
            {#if e.kb !== undefined}
              <span class="em__bar" style="--w:{Math.max(4, (e.kb / max) * 100)}%"></span>
              <span class="em__kb">{e.kb.toFixed(1)} kB{e.own ? ', own code' : ''}</span>
            {:else}
              <span class="em__kb">no separate limit</span>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .em {
    display: grid;
    gap: var(--ca-space-4);
    inline-size: 100%;
    text-align: start;
  }
  .em__table {
    inline-size: 100%;
    border-collapse: collapse;
    font-size: var(--ca-font-size-body2);
  }
  .em__table th,
  .em__table td {
    padding: var(--ca-space-2) var(--ca-space-3) var(--ca-space-2) 0;
    border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle);
    text-align: start;
    vertical-align: top;
  }
  .em__table thead th {
    color: var(--ca-text-secondary);
    font-weight: var(--ca-font-weight-medium);
  }
  .em__table code {
    font-family: var(--ca-font-mono);
    font-size: 0.92em;
    overflow-wrap: anywhere;
  }
  .em__size {
    inline-size: 11rem;
  }
  .em__bar {
    display: block;
    inline-size: var(--w);
    block-size: var(--ca-space-1);
    margin-block: var(--ca-space-2) var(--ca-space-1);
    background: var(--ca-brand-main);
  }
  .em__kb {
    color: var(--ca-text-secondary);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  @media (max-width: 599.98px) {
    .em__table thead {
      display: none;
    }
    .em__table tr {
      display: grid;
      gap: var(--ca-space-1);
      padding-block: var(--ca-space-3);
      border-block-end: var(--ca-border-width) solid var(--ca-outline-subtle);
    }
    .em__table th,
    .em__table td {
      padding: 0;
      border: 0;
    }
    .em__size {
      inline-size: auto;
    }
  }
</style>
