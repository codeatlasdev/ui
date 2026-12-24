<script lang="ts">
  import {
    AppShellLayout,
    DropdownMenuItem,
    NavItemMenu,
    NavReorder,
    PageShell,
    Card,
    type NavModule,
    type NavReorderEvent,
  } from '@codeatlasdev/ui';
  import { Folder } from '@lucide/svelte';

  type Row = { id: string; name: string; color: string; count: number };
  let rows = $state<Row[]>([
    { id: 'design', name: 'Design system', color: '#e11d48', count: 42 },
    { id: 'web', name: 'Marketing site', color: '#2563eb', count: 1280 },
    { id: 'mobile', name: 'Mobile app', color: '#16a34a', count: 0 },
  ]);
  let log = $state('Open the … menu of a row, or drag a row by its grip.');

  function reorder(e: NavReorderEvent) {
    const next = rows.slice();
    const [moved] = next.splice(e.from, 1);
    next.splice(e.to, 0, moved);
    rows = next;
    log = `Moved ${moved.name} to position ${e.to + 1}.`;
  }

  const modules: NavModule[] = $derived([
    {
      id: 'projects',
      label: 'Projects',
      icon: Folder,
      basePath: '/projects',
      items: [
        {
          label: 'Workspaces',
          collapsible: false,
          onReorder: reorder,
          items: rows.map((r) => ({
            id: r.id,
            label: r.name,
            icon: Folder,
            path: `/projects/${r.id}`,
            color: r.color,
            count: r.count,
            actions: menu,
          })),
        },
      ],
    },
    { id: 'other', label: 'Other', icon: Folder, basePath: '/other', items: [] },
  ]);

  let pathname = $state('/projects/design');
</script>

{#snippet menu()}
  <DropdownMenuItem onclick={() => (log = 'Favorite')}>{#snippet children()}Favorite{/snippet}</DropdownMenuItem>
  <DropdownMenuItem onclick={() => (log = 'Archive')} variant="destructive">{#snippet children()}Archive{/snippet}</DropdownMenuItem>
{/snippet}

<div class="stage">
  <AppShellLayout {modules} {pathname} onNavigate={(path) => (pathname = path)} reorder={NavReorder} itemMenu={NavItemMenu} persistPanel={false} mainId={null} skipLink={false}>
    <PageShell title="Workspaces" description={pathname}>
      <Card full>
        <p class="hint">{log}</p>
      </Card>
    </PageShell>
  </AppShellLayout>
</div>

<style>
  .stage {
    --stage-height: 360px;
    --ca-vh: 360px;
    position: relative;
    width: 100%;
    height: var(--stage-height);
    contain: layout paint;
    /* WebKit stops painting what a fixed box holds under containment alone, once the page scrolls; a transform cures it. */
    translate: 0;
    overflow: hidden;
    border-radius: var(--ca-radius-lg);
    box-shadow: inset 0 0 0 1px var(--ca-outline-subtle);
  }
  .hint {
    margin: 0;
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
  }
</style>
