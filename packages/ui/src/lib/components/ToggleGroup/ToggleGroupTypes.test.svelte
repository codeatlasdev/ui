<script lang="ts">
  // Type fixture (#1806), checked by svelte-check: each `onchange` parameter is inferred, never `any`.
  import ToggleGroup from './ToggleGroup.svelte';

  const items = [{ value: 'list' as const, label: 'List' }, { value: 'grid' as const, label: 'Grid' }];
  let one = $state<'list' | 'grid' | ''>('list');
  let many = $state<('list' | 'grid')[]>([]);
  let mode = $state<'single' | 'multiple'>('single');
  let either = $state<'list' | 'grid' | '' | ('list' | 'grid')[]>('');

  const isSingle = (v: 'list' | 'grid' | '') => v;
  const isMultiple = (v: ('list' | 'grid')[]) => v;
  const isEither = (v: 'list' | 'grid' | '' | ('list' | 'grid')[]) => v;
</script>

<ToggleGroup type="single" {items} value={one} onchange={(v) => (one = isSingle(v))} />
<ToggleGroup {items} value={one} onchange={(v) => (one = isSingle(v))} />
<ToggleGroup type="multiple" {items} value={many} onchange={(v) => (many = isMultiple(v))} />
<ToggleGroup type={mode} {items} value={either} onchange={(v) => (either = isEither(v))} />
