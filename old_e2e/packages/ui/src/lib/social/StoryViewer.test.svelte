<script lang="ts">
  import Button from '../components/Button/Button.svelte';
  import StoryRail from './StoryRail.svelte';
  import StoryViewer, { type StoryItem } from './StoryViewer.svelte';

  interface Props {
    onclose?: () => void;
    onindex?: (i: number) => void;
    duration?: number;
    start?: number;
  }
  let { onclose, onindex, duration = 5000, start = 0 }: Props = $props();
  let open = $state(false);
  let index = $state(0);
  // 1x1 transparent gif keeps the test offline.
  const src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const items: StoryItem[] = $derived([
    { src, alt: 'Primeiro story', author: 'Maria', time: '2 h', caption: 'Praia', duration },
    { src, alt: 'Segundo story', author: 'Maria', duration },
    { src, alt: 'Terceiro story', author: 'Maria', duration },
  ]);
  const authors = [
    { id: 1, name: 'Maria' },
    { id: 2, name: 'João', seen: true },
  ];
</script>

<StoryRail items={authors} onselect={() => ((index = start), (open = true))} />
<Button onclick={() => ((index = start), (open = true))}>Abrir stories</Button>
<StoryViewer bind:open bind:index {items} {onclose} {onindex} />
<output data-testid="index">{index}</output>
<output data-testid="open">{open}</output>
