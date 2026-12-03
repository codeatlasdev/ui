<script lang="ts">
  /**
   * Internal: the line under a text field, shared by TextField and TextArea: the error or the hint and,
   * with a `counter`, the count beside it. Not exported from the package.
   */
  import type { useFieldCounter } from './field-counter.svelte.js';
  import './field-counter.css';

  interface Props {
    /** Base id; ids derived from it: `-err`, `-hint`, `-count`. */
    id: string;
    error?: string;
    hint?: string;
    /** Classes of the hint paragraph and of the error one (`ca-tf__hint`, `ca-tf__hint ca-tf__hint--error`). */
    hintClass: string;
    errorClass: string;
    count: ReturnType<typeof useFieldCounter>;
  }

  let { id, error, hint, hintClass, errorClass, count }: Props = $props();
</script>

{#snippet message()}
  {#if error}
    <p id="{id}-err" class={errorClass} role="alert">{error}</p>
  {:else if hint}
    <p id="{id}-hint" class={hintClass}>{hint}</p>
  {/if}
{/snippet}
<!-- With a counter the hint and the count share a row; the row stays while the hint does, so a shown
     error is never re-mounted (and re-announced) when the count appears. -->
{#if count.on && (count.visible || error || hint)}
  <div class="ca-field-foot">
    {@render message()}
    {#if count.visible}
      <p id="{id}-count" class="ca-field-counter" class:ca-field-counter--warn={count.level === 'warn'} class:ca-field-counter--over={count.level === 'over'}>
        <span aria-hidden="true">{count.text}</span><span class="ca-sr-only">{count.label}</span>
      </p>
    {/if}
  </div>
{:else}
  {@render message()}
{/if}
