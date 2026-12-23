<script lang="ts">
  import { EmptyState, Screen, TextField } from '@codeatlasdev/ui';
  import { createResource } from '@codeatlasdev/ui/resource';

  const invite = createResource<{ email: string }>(async () => ({ email: 'ana@acme.example' }));
  const m = { expired: 'This invitation expired', email: 'Email', quote: 'One place for every deal.' };
</script>

<Screen kind="auth" resource={invite} entity={{ title: 'Welcome back', type: 'Sign in to continue' }} brand={{ name: 'Acme' }} primary={{ id: 'sign-in', label: 'Sign in', run: () => {} }} secondary={[{ id: 'sso', label: 'Continue with SSO', run: () => {} }]}>
  {#snippet empty()}<EmptyState title={m.expired} />{/snippet}
  {#snippet children(i)}<TextField label={m.email} type="email" value={i.email} />{/snippet}
  {#snippet aside()}<blockquote class="auth-quote"><p class="auth-quote__text">{m.quote}</p></blockquote>{/snippet}
</Screen>
