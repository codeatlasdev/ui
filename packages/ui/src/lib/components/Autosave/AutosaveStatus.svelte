<script lang="ts">
  import { useMessages } from '../../i18n/state.svelte.js';
  import { autosave } from '../../i18n/groups/autosave.js';
  import type { AutosaveState } from './autosave.svelte.js';
  const t = useMessages(autosave);

  /** The visible save state of a field: a polite `status` (kept in the tree so a change is spoken) and, on failure, an `alert` with a retry button. */
  interface Props {
    state:    AutosaveState;
    id?:      string;
    onretry:  () => void;
  }
  let { state, id, onretry }: Props = $props();
</script>

<p {id} role="status" class="ca-autosave" data-state={state}>{state === 'saving' ? t().autosave.saving : state === 'saved' ? t().autosave.saved : ''}</p>
{#if state === 'error'}
  <p class="ca-autosave ca-autosave--error" role="alert">
    {t().autosave.error}
    <button type="button" class="ca-autosave__retry" onclick={onretry}>{t().autosave.retry}</button>
  </p>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-autosave {
      margin: 0;
      font-size: var(--ca-font-size-caption);
      color: var(--ca-text-secondary);
    }
    /* The live region stays in the tree while idle (a change is only spoken in a region that exists), out of the flow. */
    .ca-autosave:empty {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .ca-autosave--error { color: var(--ca-semantic-error); }
    .ca-autosave__retry {
      padding: 0;
      margin-inline-start: var(--ca-space-1);
      border: none;
      background: transparent;
      color: inherit;
      font: inherit;
      text-decoration: underline;
    }

    /* A 44px hit area under a coarse pointer without growing the control (the shared rule in base.css lists only core controls). */
    @media (pointer: coarse) {
      .ca-autosave__retry { position: relative; }
      .ca-autosave__retry::after {
        content: "";
        position: absolute;
        top: 50%;
        left: 50%;
        width: max(100%, var(--ca-touch-target));
        height: max(100%, var(--ca-touch-target));
        translate: -50% -50%;
      }
    }
}
</style>
