<script lang="ts">
  import { CepField, PhoneField, type CepAddress } from '@codeatlasdev/ui/forms';

  let phone = $state('');
  let cep = $state('');
  let pending = $state(false);
  let address = $state<CepAddress | null>(null);

  // Demo lookup. Real apps inject ViaCEP (or any provider) here.
  async function lookup(raw: string): Promise<CepAddress | null> {
    await new Promise((r) => setTimeout(r, 600));
    return raw === '01310100'
      ? { logradouro: 'Avenida Paulista', bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP' }
      : null;
  }
</script>

<div class="col">
  <PhoneField label="WhatsApp" bind:value={phone} />
  <p class="out">value = {phone || '–'}</p>
  <CepField
    label="CEP"
    description="Try 01310-100."
    bind:value={cep}
    bind:lookupPending={pending}
    onlookup={lookup}
    onresolve={(a) => (address = a)}
  />
  <p class="out">
    {#if pending}Looking up…{:else if address}{address.logradouro}, {address.bairro} · {address.localidade}/{address.uf}{:else}–{/if}
  </p>
</div>

<style>
  .col {
    --col-max-width: 400px;
    display: flex;
    flex-direction: column;
    gap: var(--ca-space-4);
    width: 100%;
    max-width: var(--col-max-width);
  }

  .out {
    margin: 0;
    font-family: var(--ca-font-mono);
    font-size: var(--ca-font-size-caption);
    color: var(--ca-text-secondary);
  }
</style>
