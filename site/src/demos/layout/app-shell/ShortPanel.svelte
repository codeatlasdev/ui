<script lang="ts">
  import { AppShellLayout, PageShell, Card, type NavModule } from '@codeatlasdev/ui';
  import { Settings, User, CreditCard } from '@lucide/svelte';

  const modules: NavModule[] = [
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      basePath: '/settings',
      items: [
        { id: 'profile', label: 'Profile', icon: User, path: '/settings/profile' },
        { id: 'billing', label: 'Billing', icon: CreditCard, path: '/settings/billing' },
      ],
    },
  ];

  let pathname = $state('/settings/profile');

</script>

<div class="stage">
  <AppShellLayout {modules} {pathname} onNavigate={(path) => (pathname = path)} collapseShortPanel persistPanel={false} mainId={null} skipLink={false}>
    <PageShell title="Profile" description="A two-item module needs no panel: the rail is enough.">
      <Card full>
        <p class="wide-only">The rail shows from 900px up.</p>
        <p class="hint">With collapseShortPanel the content takes the width a two-link panel would waste.</p>
      </Card>
    </PageShell>
  </AppShellLayout>
</div>

<style>
  .stage {
    --stage-height: 320px;
    --ca-vh: 320px;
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
  .wide-only {
    margin: 0 0 var(--ca-space-2);
    font-size: var(--ca-font-size-body2);
    font-weight: var(--ca-font-weight-semibold);
  }
  @media (min-width: 900px) {
    .wide-only {
      display: none;
    }
  }
  .hint {
    margin: 0;
    color: var(--ca-text-secondary);
    font-size: var(--ca-font-size-body2);
  }
</style>
