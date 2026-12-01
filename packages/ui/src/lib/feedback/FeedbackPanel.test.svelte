<script lang="ts">
  import Button from '../components/Button/Button.svelte';
  import { createFeedbackCapture, type FeedbackCapture, type HtmlToImageLike } from './capture.js';
  import FeedbackPanel, { type FeedbackReport } from './FeedbackPanel.svelte';

  interface Props {
    transport?: (r: FeedbackReport) => Promise<void>;
    capture?: FeedbackCapture | null;
    filters?: ((n: Node) => boolean)[];
  }
  let { transport = async () => {}, capture, filters = [] }: Props = $props();
  let open = $state(false);

  // A 200 x 100 picture, mid-grey, so a red annotation on it is easy to find.
  const engine: () => Promise<HtmlToImageLike> = async () => ({
    async toCanvas(_node, options) {
      if (options?.filter) filters.push(options.filter);
      const c = document.createElement('canvas');
      c.width = 200;
      c.height = 100;
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.fillStyle = '#808080';
      g.fillRect(0, 0, 200, 100);
      return c;
    },
  });
  const made = createFeedbackCapture({ htmlToImage: engine });
  const used = $derived(capture === undefined ? made : (capture ?? undefined));
</script>

<Button onclick={() => (open = true)}>Relatar</Button>
<FeedbackPanel bind:open capture={used} {transport} />
