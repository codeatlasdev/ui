<script lang="ts">
  import { Breadcrumb } from '@codeatlasdev/ui';

  const uid = $props.id();
</script>

<div class="stack">
  <p id="{uid}-one">One level down</p>
  <Breadcrumb aria-labelledby="{uid}-one" items={[{ label: 'Home', href: '/' }, { label: 'Components' }]} />
  <p id="{uid}-two">Two levels down</p>
  <Breadcrumb aria-labelledby="{uid}-two" items={[{ label: 'Home', href: '/' }, { label: 'Navigation', href: '/docs/navigation/' }, { label: 'Breadcrumb' }]} />
  <p id="{uid}-four">Four levels down</p>
  <Breadcrumb
    aria-labelledby="{uid}-four"
    items={[
      { label: 'Home', href: '/' },
      { label: 'Settings', href: '/settings' },
      { label: 'Account', href: '/settings/account' },
      { label: 'Security', href: '/settings/account/security' },
      { label: 'Two-Factor Auth' },
    ]}
  />
  <p id="{uid}-root">The first page</p>
  <Breadcrumb aria-labelledby="{uid}-root" items={[{ label: 'Home' }]} />
</div>

<style>
  .stack { display: grid; gap: var(--ca-space-2); }
  p { margin: var(--ca-space-2-5) 0 0; color: var(--ca-text-secondary); font-size: var(--ca-font-size-body2); }
</style>
