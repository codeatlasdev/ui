<script lang="ts">
  import { EditableList, Select, TextField, Toaster } from '@codeatlasdev/ui';

  type Stage = { id: string; name: string; kind: string; deals: number };
  const KINDS: Record<string, string> = { open: 'Open', won: 'Won', lost: 'Lost' };
  let stages = $state<Stage[]>(
    Array.from({ length: 24 }, (_, i) => ({
      id: `s${i + 1}`,
      name: i === 0 ? 'New' : i === 23 ? 'Lost' : `Stage ${i + 1}`,
      kind: i === 23 ? 'lost' : 'open',
      deals: (i * 7) % 13,
    }))
  );
  let moveTo = $state('s1');
  let seq = 100;

  function onadd(afterId?: string) {
    const id = `n${seq++}`;
    const at = afterId ? stages.findIndex((s) => s.id === afterId) + 1 : stages.length;
    stages = [...stages.slice(0, at), { id, name: 'New stage', kind: 'open', deals: 0 }, ...stages.slice(at)];
    return id;
  }
  const onreorder = (ids: string[]) => (stages = ids.map((id) => stages.find((s) => s.id === id) as Stage));
  let removed: Stage | undefined;
  const onremove = (s: Stage) => {
    removed = s;
    stages = stages.filter((x) => x.id !== s.id);
  };
</script>

<div class="stages">
  <EditableList
    items={stages}
    getId={(s) => s.id}
    getLabel={(s) => s.name}
    label="Pipeline stages"
    addLabel="New stage"
    {onadd}
    {onreorder}
    {onremove}
    needsConfirm={(s) => s.deals > 0}
    onundo={() => removed && (stages = [...stages, removed])}
    canRemove={() => stages.length > 1}
    removeBlockedReason="Every pipeline needs a stage"
  >
    {#snippet tag(s)}{KINDS[s.kind]}{/snippet}
    {#snippet meta(s)}{s.deals} deals{/snippet}
    {#snippet detail(s)}
      <TextField label="Name" bind:value={s.name} />
      <Select label="Kind" options={Object.entries(KINDS).map(([value, label]) => ({ value, label }))} bind:value={s.kind} />
    {/snippet}
    {#snippet deleteBody(s)}
      <Select label="Move {s.deals} deals to" options={stages.filter((x) => x.id !== s.id).map((x) => ({ value: x.id, label: x.name }))} bind:value={moveTo} />
    {/snippet}
  </EditableList>
  <Toaster />
</div>

<style>
  .stages { width: 100%; max-width: 36rem; }
</style>
