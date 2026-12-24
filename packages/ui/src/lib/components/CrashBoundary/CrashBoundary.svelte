<script lang="ts">
  import { type Snippet, untrack } from 'svelte';
  import { crash } from '../../i18n/groups/crash.js';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { crashPage } from './crash-load.js';
  import type CrashPage from './CrashPage.svelte';
  const t = useMessages(crash);

  /**
   * A screen or a widget that throws while it renders shows a message with "Try again" in its place; the rest of the
   * page keeps working (#2504). `AppShellLayout` already wraps its content in one. Load errors are not this
   * (`+error.svelte`), nor are errors in event handlers.
   */
  interface Props {
    children: Snippet;
    /** Report it here. Without it an `Error` goes to `reportError` (SvelteKit's own errors already reached `handleError`). */
    onerror?: (error: unknown) => void;
    /** A new value tries the content again (the path, a record id). */
    resetKey?: unknown;
    /** Your own fallback. */
    fallback?: Snippet<[error: unknown, reset: () => void]>;
  }

  let { children, onerror, resetKey, fallback }: Props = $props();

  let Page = $state.raw<typeof CrashPage>();
  let retry: (() => void) | undefined;
  function caught(error: unknown, reset: () => void) {
    retry = reset;
    // A failed load keeps the plain message: offline, or an old page after a deploy, is when screens crash.
    crashPage.load().then((m) => (Page = m.default), () => {});
    if (onerror) onerror(error);
    else if (error instanceof Error) globalThis.reportError?.(error);
  }
  $effect(() => {
    resetKey;
    untrack(() => retry?.());
    retry = undefined;
  });
  const focus = (node: HTMLElement) => node.focus({ preventScroll: true });
</script>

<svelte:boundary onerror={caught}>
  {@render children()}
  {#snippet failed(error, reset)}
    {#if fallback}
      {@render fallback(error, reset)}
    {:else}
      <div class="ca-crash" tabindex="-1" {@attach focus}>
        {#if Page}
          <Page {error} {reset} />
        {:else}
          <p class="ca-crash__message">{t().crash.message}</p>
          <button type="button" class="ca-crash__retry" onclick={reset}>{t().crash.retry}</button>
        {/if}
      </div>
    {/if}
  {/snippet}
</svelte:boundary>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
    .ca-crash {
      flex: 1 0 auto;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--ca-space-3);
      padding: var(--ca-space-4);
      text-align: center;
      color: var(--ca-text-primary);
    }
    .ca-crash__message {
      margin: 0;
    }
    .ca-crash__retry {
      min-height: var(--ca-touch-target);
      padding: 0 var(--ca-space-4);
      border: var(--ca-border-width) solid var(--ca-outline-default);
      border-radius: var(--ca-radius-md);
      background: transparent;
      color: inherit;
      font: inherit;
    }
}
</style>
