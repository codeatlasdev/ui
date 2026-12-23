<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import './kbd.css';

  /** Other attributes go to the `<kbd>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
    class?: string;
    children?: Snippet;
  }

  let { class: className = '', children, ...rest }: Props = $props();
</script>

<kbd {...rest} class="ca-kbd {className}">{@render children?.()}</kbd>

