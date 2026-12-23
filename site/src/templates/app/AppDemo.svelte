<script lang="ts">
  // App template island: the same shell and screens as the admin template, with no sign-in.
  import BackOffice, { type Page } from '../_shared/BackOffice.svelte';
  import TemplateShell from '../_shared/TemplateShell.svelte';

  let { page, pathname }: { page: Page; pathname: string } = $props();

  const user = { name: 'Ana Lima', email: 'demo@codeatlas.dev', role: 'Admin' };
</script>

<TemplateShell base="/templates/app" {pathname} {user} products>
  <BackOffice {page} base="/templates/app" {user} products />
</TemplateShell>
