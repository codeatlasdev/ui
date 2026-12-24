<script lang="ts" module>
  import type { Snippet } from 'svelte';

  export type AuthFormMode = 'sign-in' | 'sign-up' | 'forgot' | 'reset';
  /** What the person typed. Fields a mode does not show are `''`. */
  export interface AuthFormValues {
    email: string;
    password: string;
    name: string;
  }
  /** Return `{ error }` to show a refusal; `field` puts it under that field and focuses it. */
  export type AuthFormResult = void | { error: string; field?: 'email' | 'password' | 'name' };
  export interface AuthProvider {
    id: string;
    /** The button's whole text: "Continue with Google". */
    label: string;
    icon?: Snippet;
    onclick: () => unknown;
  }
</script>

<script lang="ts">
  import { linkUrl } from '../../utils/safe-url.js';
  import { tick } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { authForm } from '../../i18n/groups/authForm.js';
  import { routed } from '../../utils/route-link.js';
  import Alert from '../Alert/Alert.svelte';
  import Button from '../Button/Button.svelte';
  import Divider from '../Divider/Divider.svelte';
  import TextField from '../TextField/TextField.svelte';
  const t = useMessages(authForm);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'onsubmit'> {
    /** @default 'sign-in' */
    mode?: AuthFormMode;
    /**
     * Your auth call. The button is pending while it runs. Return `{ error, field? }` to refuse; a throw shows
     * a generic message. In `forgot`, resolving shows the "link is on its way" state.
     */
    onsubmit: (values: AuthFormValues) => AuthFormResult | Promise<AuthFormResult>;
    /** Buttons above the form ("Continue with Google"). */
    providers?: AuthProvider[];
    forgotHref?: string;
    signUpHref?: string;
    signInHref?: string;
    class?: string;
  }

  let { mode = 'sign-in', onsubmit, providers = [], forgotHref, signUpHref, signInHref, class: className = '', ...rest }: Props = $props();

  let email = $state('');
  let password = $state('');
  let repeat = $state('');
  let name = $state('');
  let pending = $state<string | null>(null);
  let failure = $state<{ error: string; field?: string } | null>(null);
  let sent = $state(false);
  let form = $state<HTMLFormElement>();

  const errorFor = (field: string) => (failure?.field === field ? failure.error : undefined);
  const submitLabel = $derived(t().authForm[mode === 'sign-in' ? 'signIn' : mode === 'sign-up' ? 'signUp' : mode]);

  async function run(id: string, call: () => unknown) {
    if (pending) return false;
    pending = id;
    failure = null;
    try {
      return await call();
    } catch (error) {
      console.error(error);
      failure = { error: t().authForm.failed };
      return false;
    } finally {
      pending = null;
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (mode === 'reset' && password !== repeat) {
      failure = { error: t().authForm.mismatch, field: 'repeat' };
    } else {
      const result = await run('submit', () => onsubmit({ email, password, name }));
      if (result === false) return;
      if (result) failure = result as { error: string; field?: string };
      else if (mode === 'forgot') sent = true;
    }
    if (!failure?.field) return;
    await tick();
    form?.querySelector<HTMLInputElement>(`[name="${failure.field}"]`)?.focus();
  }
</script>

<div {...rest} class="ca-auth-form {className}">
  {#if sent && mode === 'forgot'}
    <Alert severity="success" role="status">{t().authForm.sent}</Alert>
  {:else}
    {#if providers.length}
      {#each providers as provider (provider.id)}
        <Button variant="outlined" tone="neutral" fullWidth loading={pending === provider.id} onclick={() => run(provider.id, provider.onclick)}>
          {#snippet leading()}{@render provider.icon?.()}{/snippet}
          {provider.label}
        </Button>
      {/each}
      <div class="ca-auth-form__or"><Divider /><span>{t().authForm.or}</span><Divider /></div>
    {/if}
    {#if failure && !failure.field}
      <Alert severity="error" role="alert">{failure.error}</Alert>
    {/if}
    <form class="ca-auth-form__fields" method="post" bind:this={form} onsubmit={submit}>
      {#if mode === 'sign-up'}
        <TextField label={t().authForm.name} name="name" autocomplete="name" required requiredIndicator={false} error={errorFor('name')} bind:value={name} />
      {/if}
      {#if mode !== 'reset'}
        <TextField label={t().authForm.email} name="email" type="email" autocomplete="email" required requiredIndicator={false} error={errorFor('email')} bind:value={email} />
      {/if}
      {#if mode !== 'forgot'}
        <TextField label={mode === 'reset' ? t().authForm.newPassword : t().authForm.password} name="password" type="password" revealable autocomplete={mode === 'sign-in' ? 'current-password' : 'new-password'} required requiredIndicator={false} error={errorFor('password')} bind:value={password} />
      {/if}
      {#if mode === 'reset'}
        <TextField label={t().authForm.confirmPassword} name="repeat" type="password" revealable autocomplete="new-password" required requiredIndicator={false} error={errorFor('repeat')} bind:value={repeat} />
      {/if}
      {#if mode === 'sign-in' && forgotHref}
        <a class="ca-link ca-auth-form__forgot" href={linkUrl(forgotHref, 'AuthForm')} onclick={routed()}>{t().authForm.forgotLink}</a>
      {/if}
      <Button type="submit" fullWidth loading={pending === 'submit'}>{submitLabel}</Button>
    </form>
  {/if}
  {#if mode === 'sign-in' && signUpHref}
    <a class="ca-link ca-auth-form__switch" href={linkUrl(signUpHref, 'AuthForm')} onclick={routed()}>{t().authForm.signUpLink}</a>
  {:else if mode !== 'sign-in' && signInHref}
    <a class="ca-link ca-auth-form__switch" href={linkUrl(signInHref, 'AuthForm')} onclick={routed()}>{t().authForm.signInLink}</a>
  {/if}
</div>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-auth-form,
    .ca-auth-form__fields { display: flex; flex-direction: column; gap: var(--ca-space-4); }
    .ca-auth-form__or { display: flex; align-items: center; gap: var(--ca-space-3); color: var(--ca-text-secondary); font-size: var(--ca-font-size-caption); }
    .ca-auth-form__or > :global(.ca-divider) { flex: 1; margin: 0; }
    .ca-auth-form__forgot { align-self: flex-end; font-size: var(--ca-font-size-body2); }
    .ca-auth-form__switch { align-self: center; font-size: var(--ca-font-size-body2); }
}
</style>
