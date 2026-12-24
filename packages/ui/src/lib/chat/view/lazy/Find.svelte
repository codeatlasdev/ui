<script lang="ts">
  import FindBar from '../../../components/FindBar/FindBar.svelte';

  /** Find in the conversation; it opens as it arrives, since a key press asked for it. */
  let { texts, container, onjump }: {
    texts: { key: string; text: string }[];
    container: HTMLElement | undefined;
    onjump: (key: string | number) => unknown;
  } = $props();

  let open = $state(true);
  const focus = (node: HTMLElement) => node.querySelector('input')?.focus();
</script>

<div class="ca-agent-chat__find" {@attach focus}>
  <FindBar bind:open {texts} {container} {onjump} />
</div>
