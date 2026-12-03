<script lang="ts">
  import { Copy } from '@lucide/svelte';
  import { Chip, IconButton, NumberField, PropertyList, PropertyRow, Select, TextField, toast } from '@codeatlasdev/ui';

  const stages = [
    { value: 'new', label: 'New' },
    { value: 'meeting', label: 'Meeting booked' },
    { value: 'won', label: 'Won' },
  ];
  const labels = ['Hot', 'Partner', 'Renewal'];

  let stage = $state('meeting');
  let amount = $state(12500);
  let email = $state('');
  let picked = $state<string[]>(['Hot']);
  let name = $state('Ana Souza');
  let open = $state(true);

  const save = (apply: () => void) => async () => {
    await new Promise((r) => setTimeout(r, 400));
    apply();
  };
  const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
  const fail = () => toast.error('Could not save');
</script>

<div class="panel">
  <PropertyList label="Deal" density="compact" count={5} collapsible bind:open>
    <PropertyRow label="Stage" onsave={save(() => {})} onerror={fail}>
      {#snippet value()}{stages.find((s) => s.value === stage)?.label}{/snippet}
      {#snippet editor({ save: commit })}
        <Select label="Stage" hideLabel options={stages} value={stage} onchange={(v) => { stage = String(v); void commit(v); }} />
      {/snippet}
    </PropertyRow>
    <PropertyRow label="Amount" inline onsave={save(() => {})} onerror={fail}>
      {#snippet value()}{money(amount)}{/snippet}
      {#snippet editor({ save: commit })}
        <NumberField label="Amount" hideLabel bind:value={amount} onkeydown={(e) => e.key === 'Enter' && commit(amount)} />
      {/snippet}
    </PropertyRow>
    <PropertyRow label="Owner" inline onsave={save(() => {})} onerror={fail}>
      {#snippet value()}{name}{/snippet}
      {#snippet editor({ save: commit })}
        <TextField label="Owner" hideLabel bind:value={name} onkeydown={(e) => e.key === 'Enter' && commit(name)} />
      {/snippet}
      {#snippet actions()}
        <IconButton variant="ghost" size="sm" aria-label="Copy owner" onclick={() => navigator.clipboard?.writeText(name)}><Copy size={14} /></IconButton>
      {/snippet}
    </PropertyRow>
    <PropertyRow label="Labels" onsave={save(() => {})} onerror={fail}>
      {#snippet value()}{#each picked as p (p)}<Chip label={p} size="sm" />{/each}{/snippet}
      {#snippet editor({ save: commit })}
        {#each labels as l (l)}
          <label class="opt"><input type="checkbox" checked={picked.includes(l)} onchange={() => { picked = picked.includes(l) ? picked.filter((x) => x !== l) : [...picked, l]; void commit(picked); }} /> {l}</label>
        {/each}
      {/snippet}
    </PropertyRow>
    <PropertyRow label="Email" inline onsave={save(() => {})} onerror={fail}>
      {#snippet value()}{email || undefined}{/snippet}
      {#snippet editor({ save: commit })}
        <TextField label="Email" hideLabel type="email" bind:value={email} onkeydown={(e) => e.key === 'Enter' && commit(email)} />
      {/snippet}
    </PropertyRow>
    <PropertyRow label="Created by" />
  </PropertyList>
</div>

<style>
  .panel { --panel-width: 340px; width: var(--panel-width); max-width: 100%; }
  .opt { display: flex; align-items: center; gap: var(--ca-space-2); min-height: var(--ca-space-8); }
</style>
