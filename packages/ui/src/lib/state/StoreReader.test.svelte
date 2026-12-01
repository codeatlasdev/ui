<script lang="ts">
  import { getEditor } from './store-fixture.svelte.js';
  const editor = getEditor();
</script>

<p data-testid="label">{editor.label}</p>
<button type="button" onclick={() => (editor.draft = 'typed')}>type</button>
