<script lang="ts">
  /** The field of the cell being edited in a `SpreadsheetGrid`, with why its value was refused. A fragment, so it takes no attributes. */
  interface Props {
    editing: { draft: string; error: string };
    label: string;
    numeric: boolean;
    errorId: string;
    onkeydown: (e: KeyboardEvent) => void;
    onblur: () => void;
  }

  let { editing = $bindable(), label, numeric, errorId, onkeydown, onblur }: Props = $props();
</script>

<input
  class="ca-spreadsheet__input"
  type="text"
  inputmode={numeric ? 'decimal' : undefined}
  aria-label={label}
  aria-invalid={editing.error ? 'true' : undefined}
  aria-describedby={editing.error ? errorId : undefined}
  bind:value={editing.draft}
  {onkeydown}
  {onblur}
  {@attach (node) => { node.focus(); node.setSelectionRange(node.value.length, node.value.length); }}
/>
{#if editing.error}<span class="ca-spreadsheet__error" role="alert" id={errorId}>{editing.error}</span>{/if}
