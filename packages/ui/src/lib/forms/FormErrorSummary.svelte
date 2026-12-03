<script lang="ts" module>
  /** One problem of the form: `for` is the control's `id` (or its `name`), `message` what to fix. */
  export interface FormError {
    for: string;
    message: string;
  }
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  import { tick } from 'svelte';
  import Alert from '../components/Alert/Alert.svelte';
  import { forms } from '../i18n/groups/forms.js';
  import { useMessages } from '../i18n/state.svelte.js';
  import { focusField } from '../utils/focus-invalid.js';
  const t = useMessages(forms);

  /**
   * The problems of a form, listed at its top after a failed submit (#835). Each one is a link that
   * scrolls to its field and focuses it. Renders nothing while `errors` is empty. Call `focus()` after
   * the failed submit so the summary is read and the person starts from it; it never takes focus by
   * itself, so validation that runs while typing does not pull focus away.
   */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class'> {
    errors: FormError[];
    /** Heading of the summary. Default: "Fix N fields to continue" (localized). */
    title?: string;
    class?: string;
  }

  let { errors, title, class: className = '', ...rest }: Props = $props();
  let root = $state<HTMLElement>();

  /** Moves focus to the summary (after the list has rendered). Call it when a submit fails. */
  export async function focus() {
    await tick();
    const box = root?.querySelector<HTMLElement>('.ca-alert');
    if (!box) return;
    box.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    box.focus({ preventScroll: true });
  }

  /** The control an error names: by `id`, else by `name` inside the summary's form (or the page). */
  function target(name: string): HTMLElement | null {
    const byId = document.getElementById(name);
    if (byId) return byId;
    const scope: ParentNode = root?.closest('form') ?? document;
    return scope.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`);
  }

  function go(e: MouseEvent, name: string) {
    const el = target(name);
    if (!el) return;
    e.preventDefault();
    focusField(el);
  }
</script>

{#if errors.length}
  <div {...rest} bind:this={root} class="ca-form-errors {className}">
    <Alert severity="error" title={title ?? t().forms.errorSummary(errors.length)} tabindex={-1}>
      <ul class="ca-form-errors__list">
        {#each errors as error, i (`${error.for}-${i}`)}
          <li><a class="ca-form-errors__link" href="#{error.for}" onclick={(e) => go(e, error.for)}>{error.message}</a></li>
        {/each}
      </ul>
    </Alert>
  </div>
{/if}

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-form-errors__list {
      margin: 0;
      padding-inline-start: var(--ca-space-4);
      display: flex;
      flex-direction: column;
      gap: var(--ca-space-1);
    }
    .ca-form-errors__link {
      color: inherit;
      text-decoration: underline;
      text-underline-offset: var(--ca-space-0-5);
    }
    .ca-form-errors__link:hover { text-decoration-thickness: var(--ca-border-width-strong); }
}
</style>
