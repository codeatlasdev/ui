<script lang="ts">
  import { AuthCard, AuthForm, type AuthFormValues } from '@codeatlasdev/ui';

  async function signIn({ password }: AuthFormValues) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    if (password !== 'demo') return { error: 'The password is "demo".', field: 'password' as const };
  }
</script>

<AuthCard title="Sign in">
  <AuthForm
    providers={[{ id: 'sso', label: 'Continue with SSO', onclick: () => {} }]}
    onsubmit={signIn}
    forgotHref="#forgot"
    signUpHref="#register"
  />
</AuthCard>
