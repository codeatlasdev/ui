<script lang="ts">
  import { EmptyState, Screen, TextField } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  const invite = createResource<{ email: string }>(async () => ({ email: 'ana@acme.example' }));
</script>

<div class="frame">
  <Screen kind="auth" resource={invite} entity={{ title: 'Welcome back', type: 'Sign in to continue' }} brand={{ name: 'Acme' }} primary={{ id: 'sign-in', label: 'Sign in', run: () => {} }} secondary={[{ id: 'sso', label: 'Continue with SSO', run: () => {} }]}>
    {#snippet empty()}<EmptyState title="This invitation expired" />{/snippet}
    {#snippet children(i)}<TextField label="Email" type="email" value={i.email} />{/snippet}
    {#snippet aside()}<blockquote class="auth-quote"><p class="auth-quote__text">One place for every deal.</p></blockquote>{/snippet}
  </Screen>
</div>

<style>
  /* The screen is a size container: it adds no width of its own, so the frame takes the preview's (#1748). */
  .frame { inline-size: 100%; block-size: 34rem; overflow: auto; }
</style>
