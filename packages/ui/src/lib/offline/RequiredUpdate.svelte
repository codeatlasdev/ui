<script lang="ts">
  // The blocking half of `UpdateNotice`, in its own chunk: most releases never require an update.
  import { useMessages } from '../i18n/state.svelte.js';
  import { offline } from '../i18n/groups/offline.js';
  import Button from '../components/Button/Button.svelte';
  import '../components/layer-text.css';
  import '../components/Dialog/dialog.css';

  let { onreload }: { onreload: () => void } = $props();

  const t = useMessages(offline);
  const uid = $props.id();
</script>

<!-- Too old to keep using: no close button, and Escape does nothing. The platform's own modal: `Dialog` would bring the
     layer code, 16 kB, to every app that shows the notice. A browser closes it on a second Escape whatever `cancel`
     says (#2189), so it opens again. -->
<dialog
  class="ca-overlay ca-dialog ca-update-notice__required"
  role="alertdialog"
  aria-labelledby="{uid}-title"
  aria-describedby="{uid}-text"
  data-state="open"
  data-ca-blur="sheet"
  {@attach (node) => node.showModal()}
  oncancel={(e) => e.preventDefault()}
  onclose={(e) => e.currentTarget.isConnected && e.currentTarget.showModal()}
>
  <h2 id="{uid}-title" class="ca-dialog__title">{t().offline.requiredTitle}</h2>
  <p id="{uid}-text" class="ca-update-notice__text">{t().offline.requiredBody}</p>
  <Button fullWidth onclick={onreload}>{t().offline.reload}</Button>
</dialog>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-update-notice__text {
      margin: 0;
    }

    /* Over `dialog.ca-dialog`, whose parts pad themselves. */
    dialog.ca-update-notice__required[open] { display: grid; gap: var(--ca-space-3); padding: var(--ca-space-5); }
}
</style>
