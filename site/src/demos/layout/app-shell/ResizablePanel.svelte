<script lang="ts">
  import { AppShellLayout, PageShell, Card, type NavModule } from '@codeatlasdev/ui';
  import { Folder } from '@lucide/svelte';

  const modules: NavModule[] = [
    {
      id: 'projects',
      label: 'Projects',
      icon: Folder,
      basePath: '/projects',
      items: [
        { id: 'a', label: 'Quarterly revenue forecast and planning', icon: Folder, path: '/projects/revenue' },
        { id: 'b', label: 'Customer onboarding experience redesign', icon: Folder, path: '/projects/onboarding' },
        { id: 'c', label: 'Infrastructure cost review', icon: Folder, path: '/projects/infra' },
      ],
    },
    { id: 'other', label: 'Other', icon: Folder, basePath: '/other', items: [] },
  ];

  let pathname = $state('/projects/revenue');

</script>

<div class="stage">
  <AppShellLayout {modules} {pathname} onNavigate={(path) => (pathname = path)} panelWidth={280} resizablePanel persistPanel={false} mainId={null} skipLink={false}>
    <PageShell title="Wider panel" description="Drag the panel edge, or focus it and use the arrow keys.">
      <Card full>
        <p class="hint">The panel starts at 280px and holds between 160px and 480px.</p>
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
