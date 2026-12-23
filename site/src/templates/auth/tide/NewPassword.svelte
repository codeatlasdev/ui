<script lang="ts">
  import { Button, PasswordStrength, Stack, TextField } from '@codeatlasdev/ui';
  import { Check, Circle } from '@lucide/svelte';
  import { passwordRules } from './rules';

  let { email, onsaved }: { email: string; onsaved: () => void } = $props();

  let password = $state('');
  let tried = $state(false);
  let loading = $state(false);
  const rules = $derived(passwordRules(password, email));
  const ok = $derived(rules.every((r) => r.met));

  function save(e: Event) {
    e.preventDefault();
    tried = true;
    if (!ok) return;
    loading = true;
    setTimeout(() => {
      loading = false;
      onsaved();
    }, 700);
  }
</script>

<form onsubmit={save} novalidate>
  <Stack gap="3.5">
    <TextField label="New password" type="password" size="lg" revealable bind:value={password}
      autocomplete="new-password" error={tried && !ok ? 'Meet all four rules below.' : undefined} />
    <PasswordStrength value={password} layout="inline" />
    <ul class="tide-rules" aria-live="polite">
      {#each rules as rule (rule.label)}
        <li class={{ 'is-met': rule.met }}>
          {#if rule.met}<Check size={16} aria-hidden="true" />{:else}<Circle size={16} aria-hidden="true" />{/if}
          <span>{rule.label}<span class="ca-sr-only">{rule.met ? ', done' : ', not yet'}</span></span>
        </li>
      {/each}
    </ul>
    <Button type="submit" size="lg" fullWidth {loading}>Save new password</Button>
  </Stack>
</form>

<style>
  .tide-rules { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--ca-space-2); }
  li { display: flex; align-items: center; gap: var(--ca-space-2); font-size: var(--ca-font-size-body2); color: var(--ca-text-secondary); }
  li.is-met { color: var(--ca-semantic-success-fg); }
</style>
