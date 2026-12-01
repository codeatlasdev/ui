<script lang="ts" module>
  import type { ConsoleLine, NetworkEntry } from './capture.js';

  /** What `transport` receives. */
  export interface FeedbackReport {
    message: string;
    /** The screenshot, annotated if the person drew on it; `null` when none was taken or wanted. */
    screenshot: Blob | null;
    /** Recent console lines, already redacted; empty when the person left activity out. */
    console: ConsoleLine[];
    /** Recent requests, query values hidden; empty when the person left activity out. */
    network: NetworkEntry[];
    /** The page, without query values or fragment. */
    page: string;
    at: number;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import type { ComponentProps } from 'svelte';
  import Alert from '../components/Alert/Alert.svelte';
  import Button from '../components/Button/Button.svelte';
  import Checkbox from '../components/Checkbox/Checkbox.svelte';
  import Dialog from '../components/Dialog/Dialog.svelte';
  import TextArea from '../components/TextArea/TextArea.svelte';
  import { useMessages } from '../i18n/state.svelte.js';
  import { feedbackPanel } from '../i18n/groups/feedbackPanel.js';
  import { announce } from '../utils/announce.js';
  import AnnotationEditor from './AnnotationEditor.svelte';
  import type { FeedbackCapture } from './capture.js';
  import { redactUrl } from './redact.js';
  const t = useMessages(feedbackPanel);

  /**
   * FeedbackPanel: a problem report with a screenshot that was redacted before it left the page. It opens
   * as a dialog, takes the screenshot through `capture` (the panel itself is left out of it, fields and PII
   * are pixelated), lets the person draw on it, and hands `transport` one `FeedbackReport`. Without `capture`
   * it is a plain message form; when the screenshot engine is missing the report goes without a picture.
   *
   * <FeedbackPanel bind:open {capture} transport={(r) => fetch('/api/report', { method: 'POST', body: toForm(r) })} />
   */
  interface Props extends Omit<ComponentProps<typeof Dialog>, 'open' | 'capture' | 'transport' | 'onsent' | 'size' | 'title' | 'data-ca-feedback-exclude' | 'children' | 'class'> {
    open?: boolean;
    /** `createFeedbackCapture()` started at app start, so the console and request buffers are full. */
    capture?: FeedbackCapture;
    /** Sends the report. A rejection shows the failure and lets the person try again. */
    transport: (report: FeedbackReport) => Promise<void>;
    onsent?: (report: FeedbackReport) => void;
  }

  let { open = $bindable(false), capture, transport, onsent, ...rest }: Props = $props();

  let message = $state('');
  let shot = $state<Blob | null>(null);
  let shotUrl = $state<string>();
  let taking = $state(false);
  let includeShot = $state(true);
  let includeActivity = $state(true);
  let editing = $state(false);
  let status = $state<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  function setShot(blob: Blob | null) {
    if (shotUrl) URL.revokeObjectURL(shotUrl);
    shot = blob;
    shotUrl = blob ? URL.createObjectURL(blob) : undefined;
  }

  // Opening takes the screenshot, once the panel is on the page (it is excluded from the picture).
  $effect(() => {
    if (!open || !capture) return;
    const c = capture;
    untrack(() => {
      message = '';
      status = 'idle';
      editing = false;
      includeShot = true;
      includeActivity = true;
      taking = true;
    });
    let cancelled = false;
    c.screenshot().then((blob) => {
      if (cancelled) return;
      setShot(blob);
      taking = false;
    });
    return () => {
      cancelled = true;
      taking = false;
      setShot(null);
    };
  });

  const canSend = $derived(message.trim().length > 0 && !taking && status !== 'sending');

  async function send() {
    status = 'sending';
    const withActivity = !!capture && includeActivity;
    const report: FeedbackReport = {
      message: message.trim(),
      screenshot: includeShot ? shot : null,
      console: withActivity ? (capture?.consoleLines() ?? []) : [],
      network: withActivity ? (capture?.networkEntries() ?? []) : [],
      page: redactUrl(location.href),
      at: Date.now(),
    };
    try {
      await transport(report);
      status = 'sent';
      announce(t().feedbackPanel.sent);
      onsent?.(report);
    } catch {
      status = 'failed';
      announce(t().feedbackPanel.failed, 'assertive');
    }
  }
</script>

<Dialog {...rest} bind:open size="lg" title={t().feedbackPanel.title} data-ca-feedback-exclude>
  {#if status === 'sent'}
    <p class="ca-feedback__sent">{t().feedbackPanel.sent}</p>
  {:else if editing && shotUrl}
    <AnnotationEditor
      src={shotUrl}
      oncancel={() => (editing = false)}
      onsave={(png) => {
        setShot(png);
        editing = false;
      }}
    />
  {:else}
    <form
      class="ca-feedback"
      id="ca-feedback-form"
      onsubmit={(e) => {
        e.preventDefault();
        if (canSend) send();
      }}
    >
      <TextArea
        label={t().feedbackPanel.message}
        placeholder={t().feedbackPanel.messagePlaceholder}
        bind:value={message}
        rows={4}
        required
      />
      {#if capture}
        <Checkbox label={t().feedbackPanel.screenshot} bind:checked={includeShot} disabled={taking || !shot} />
        {#if taking}
          <p class="ca-feedback__note">{t().feedbackPanel.capturing}</p>
        {:else if !shot}
          <p class="ca-feedback__note">{t().feedbackPanel.unavailable}</p>
        {:else if includeShot && shotUrl}
          <div class="ca-feedback__shot">
            <img src={shotUrl} alt={t().feedbackPanel.preview} />
            <Button size="sm" variant="outlined" tone="neutral" onclick={() => (editing = true)}>{t().feedbackPanel.annotate}</Button>
          </div>
        {/if}
        <Checkbox label={t().feedbackPanel.activity} bind:checked={includeActivity} />
      {/if}
      {#if status === 'failed'}
        <Alert severity="error">{t().feedbackPanel.failed}</Alert>
      {/if}
    </form>
  {/if}

  {#snippet actions()}
    {#if status === 'sent'}
      <Button onclick={() => (open = false)}>{t().feedbackPanel.done}</Button>
    {:else if !editing}
      <Button variant="ghost" tone="neutral" onclick={() => (open = false)}>{t().feedbackPanel.cancel}</Button>
      <Button type="submit" form="ca-feedback-form" loading={status === 'sending'} disabled={!canSend}>{t().feedbackPanel.send}</Button>
    {/if}
  {/snippet}
</Dialog>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  :global(.ca-feedback) { display: grid; gap: var(--ca-space-3); }
  :global(.ca-feedback__note), :global(.ca-feedback__sent) { margin: 0; color: var(--ca-text-secondary); }
  :global(.ca-feedback__shot) { display: grid; gap: var(--ca-space-2); justify-items: start; }
  :global(.ca-feedback__shot > img) {
    max-inline-size: 100%;
    max-block-size: 16rem;
    border: var(--ca-border-width) solid var(--ca-outline-default);
    border-radius: var(--ca-radius-md);
  }
}
</style>
