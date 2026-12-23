<script lang="ts">
  import SortableList from '../SortableList/SortableList.svelte';
  import ListItem from './ListItem.svelte';
  let items = $state([{ id: 'a', name: 'Cover' }, { id: 'b', name: 'Prices' }]);
  let open = $state('a');
</script>

<SortableList {items} label="Sections" variant="rows" getId={(s) => s.id} onreorder={() => {}}>
  {#snippet item(s)}
    <ListItem title={s.name} current={open === s.id} chevron={false} onclick={() => (open = s.id)} />
  {/snippet}
</SortableList>
