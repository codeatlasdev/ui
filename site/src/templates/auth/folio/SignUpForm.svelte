<script lang="ts">
  import { Button, ChipGroup, PasswordStrength, Stack, SwatchGroup, TextField } from '@codeatlasdev/ui';
  import { ACCENTS, addressError, type Draft, slug, TRADE_ITEMS } from './data';
  import PreviewStrip from './PreviewStrip.svelte';

  let { draft = $bindable(), onpublished }: { draft: Draft; onpublished: () => void } = $props();

  let email = $state('');
  let password = $state('');
  let tried = $state(false);
  let loading = $state(false);
  /** The address follows the first name until the person writes their own. */
  let own = false;

  const errors = $derived({
    name: tried && !draft.name.trim() ? 'Type the name your clients know you by.' : undefined,
    address: addressError(draft.address) ?? (tried && !draft.address ? 'Choose an address for your page.' : undefined),
    email: tried && !/^\S+@\S+\.\S+$/.test(email) ? 'Type an email like ana@example.com.' : undefined,
    password: tried && password.length < 8 ? 'Use at least 8 characters.' : undefined,
  });

  function named(value: string) {
    if (!own) draft.address = slug(value.trim().split(' ')[0] ?? '');
  }

  function submit(e: SubmitEvent) {
    e.preventDefault();
    tried = true;
    const form = e.currentTarget as HTMLFormElement;
    if (Object.values(errors).some(Boolean)) {
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    loading = true;
    setTimeout(() => {
      loading = false;
      onpublished();
    }, 800);
  }
</script>

<form onsubmit={submit} novalidate>
  <Stack gap="4">
    <TextField label="Name" bind:value={draft.name} oninput={named} error={errors.name} autocomplete="name" placeholder="Ana Souza" />
    <TextField label="Your address" prefix="folio.site/" bind:value={draft.address} error={errors.address} placeholder="ana"
      autocomplete="off" oninput={(v) => ((own = true), (draft.address = slug(v)))} />
    <ChipGroup label="What you do" items={TRADE_ITEMS} bind:value={draft.trade} />
    <div class="folio-accent">
      <span id="accent-label">Accent</span>
      <SwatchGroup items={ACCENTS} bind:value={draft.accent} aria-label="Accent" />
    </div>
    <TextField label="Email" type="email" bind:value={email} error={errors.email} autocomplete="email" />
    <TextField label="Password" type="password" revealable bind:value={password} error={errors.password} autocomplete="new-password">
      {#snippet below()}<PasswordStrength value={password} layout="inline" hideWhenEmpty />{/snippet}
    </TextField>
    <PreviewStrip {draft} />
    <Button type="submit" size="lg" fullWidth {loading}>Publish my page</Button>
  </Stack>
</form>

<style>
  .folio-accent { display: flex; flex-direction: column; gap: var(--ca-space-2); font-size: var(--ca-font-size-caption); font-weight: var(--ca-font-weight-medium); color: var(--ca-text-primary); }
</style>
