<script lang="ts">
  import StoreReader from './StoreReader.test.svelte';
  import { setEditor } from './store-fixture.svelte.js';

  let { user, during, text = '' }: { user: string; during?: () => void; text?: string } = $props();
  const editor = setEditor();
  const init = () => {
    editor.user = user;
    editor.draft = text;
    during?.();
  };
  init();
</script>

<StoreReader />
