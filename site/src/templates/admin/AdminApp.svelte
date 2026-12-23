<script lang="ts">
  // Admin template island: demo auth guard + AppShellLayout + the selected page.
  import { onMount } from 'svelte';
  import { getUser, logout, type AuthUser } from '../_shared/auth';
  import BackOffice, { type Page } from '../_shared/BackOffice.svelte';
  import TemplateShell from '../_shared/TemplateShell.svelte';

  interface Props {
    page: Page;
    pathname: string;
  }
  let { page, pathname }: Props = $props();

  const SIGN_IN = '/templates/admin/sign-in/';

  // The shell chrome does not depend on the session, so it is server-rendered and painted at once.
  // Only the page body waits for the guard (demo auth lives in localStorage, client-only).
  const PENDING: AuthUser = { name: 'Account', email: '', role: 'Admin' };
  let user = $state<AuthUser | null>(null);

  onMount(() => {
    const current = getUser();
    if (!current) {
      location.replace(SIGN_IN);
      return;
    }
    user = current;
  });

  function signOut() {
    logout();
    location.assign(SIGN_IN);
  }
</script>

<TemplateShell base="/templates/admin" {pathname} user={user ?? PENDING} onSignOut={user ? signOut : undefined}>
  {#if user}<BackOffice {page} base="/templates/admin" {user} />{/if}
</TemplateShell>
