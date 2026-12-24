<script lang="ts">
  /**
   * EmailBuilder: builds an email from blocks (heading, text, button, image, divider, spacer) and settings, with a
   * preview at the width of the column mail clients draw (600 px).
   *
   *   <EmailBuilder bind:design label="Welcome email" />
   *   const html = renderEmailHtml(design, { lang: 'pt-BR' });
   *
   * `design` is plain JSON (`serializeEmailDesign` and `parseEmailDesign` go to and from text without loss). The
   * HTML `renderEmailHtml` writes has every style inline and needs no external CSS; the preview is that same HTML
   * in a sandboxed frame, so what you see is what the client receives. Blocks are edited with the content block
   * editor: add, drag or Alt+Up/Down to reorder, duplicate, remove. An image without alt text or a button without
   * an absolute link is listed as a problem.
   */
  import type { HTMLAttributes } from 'svelte/elements';
  import { scrollFocusable } from '../actions/scroll-focusable.js';
  import ColorField from '../components/ColorField/ColorField.svelte';
  import CopyButton from '../components/CopyButton/CopyButton.svelte';
  import Fieldset from '../components/Field/Fieldset.svelte';
  import Select from '../components/Select/Select.svelte';
  import TextField from '../components/TextField/TextField.svelte';
  import BlockEditor from '../content/BlockEditor.svelte';
  import type { Block, BlockDef, BlockSet, Field } from '../content/blocks.js';
  import { editor as editorMessages } from '../i18n/groups/editor.js';
  import { useLocale, useMessages } from '../i18n/state.svelte.js';
  import { defaultEmailDesign, type EmailDesign, type EmailSettings, emailBlocks, renderEmailHtml } from './email.js';

  /** Other attributes go to the root `<section>`. */
  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'onchange' | 'class' | 'aria-label'> {
    /** Bindable. The email: `{ settings, blocks }`. */
    design?: EmailDesign;
    /** Accessible name of the builder. */
    label: string;
    /** Every change of the design. */
    onchange?: (design: EmailDesign) => void;
    class?: string;
  }

  let { design = $bindable(defaultEmailDesign()), label, onchange, class: className = '', ...rest }: Props = $props();

  const t = useMessages(editorMessages);
  const locale = useLocale();
  const set = emailBlocks as unknown as BlockSet<Readonly<Record<string, BlockDef>>>;

  const html = $derived(renderEmailHtml(design, { lang: locale() }));
  const setting = <K extends keyof EmailSettings>(key: K, value: EmailSettings[K]) => {
    design.settings[key] = value;
    onchange?.(design);
  };

  const typeLabel = (type: string) => Object.hasOwn(t().editor.email.types, type) ? (t().editor.email.types as Record<string, string>)[type] : type;
  const fieldLabel = (name: string, field: Field) => (t().editor.email.fields as Record<string, string>)[name] ?? field.label ?? name;
  const optionLabel = (name: string, option: string) => (name === 'align' ? (t().editor.email.aligns as Record<string, string>)[option] : undefined) ?? option;

  let frame = $state<HTMLIFrameElement>();
  let height = $state(480);
  /** The frame is as tall as the email, so the page scrolls once, not twice. */
  function fit() {
    const doc = frame?.contentDocument;
    if (doc?.documentElement) height = Math.max(160, doc.documentElement.scrollHeight);
  }
</script>

<section {...rest} class="ca-email-builder {className}" aria-label={label}>
  <div class="ca-email-builder__edit">
    <Fieldset legend={t().editor.email.settings}>
      <TextField label={t().editor.email.subject} value={design.settings.subject} oninput={(v) => setting('subject', v)} />
      <TextField label={t().editor.email.preheader} value={design.settings.preheader} oninput={(v) => setting('preheader', v)} />
      <div class="ca-email-builder__colors">
        <ColorField label={t().editor.email.background} value={design.settings.backgroundColor} onchange={(v) => setting('backgroundColor', v)} />
        <ColorField label={t().editor.email.canvas} value={design.settings.canvasColor} onchange={(v) => setting('canvasColor', v)} />
        <ColorField label={t().editor.email.textColor} value={design.settings.textColor} onchange={(v) => setting('textColor', v)} />
        <ColorField label={t().editor.email.accent} value={design.settings.accentColor} onchange={(v) => setting('accentColor', v)} />
      </div>
      <Select
        label={t().editor.email.font}
        value={design.settings.font}
        options={(['sans', 'serif', 'mono'] as const).map((f) => ({ value: f, label: t().editor.email.fonts[f] }))}
        onchange={(v) => setting('font', v as EmailSettings['font'])}
      />
    </Fieldset>
    <BlockEditor
      bind:blocks={design.blocks}
      {set}
      label={t().editor.email.editor}
      {typeLabel}
      {fieldLabel}
      {optionLabel}
      onchange={() => onchange?.(design)}
    />
  </div>

  <div class="ca-email-builder__view">
    <div class="ca-email-builder__bar">
      <h3 class="ca-email-builder__title">{t().editor.email.preview}</h3>
      <CopyButton value={html} label={t().editor.email.copyHtml} size="sm" variant="outlined" toast={t().editor.email.copied} />
    </div>
    <div class="ca-email-builder__scroll" {@attach scrollFocusable()}>
      <iframe
        bind:this={frame}
        class="ca-email-builder__frame"
        title={t().editor.email.previewTitle}
        sandbox="allow-same-origin"
        srcdoc={html}
        style:--ca-email-h="{height}px"
        onload={fit}
      ></iframe>
    </div>
  </div>
</section>

<style>
@layer ca.reset, ca.tokens, ca.themes, ca.base, ca.materials, ca.utilities, ca.components;
@layer ca.components {
  .ca-email-builder { container-type: inline-size; display: grid; gap: var(--ca-space-6); min-width: 0; }
  .ca-email-builder__edit { display: flex; flex-direction: column; gap: var(--ca-space-6); min-width: 0; }
  .ca-email-builder__colors { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: var(--ca-space-3); }
  .ca-email-builder__view { display: flex; flex-direction: column; gap: var(--ca-space-2); min-width: 0; }
  .ca-email-builder__bar { display: flex; align-items: center; justify-content: space-between; gap: var(--ca-space-2); }
  .ca-email-builder__title { margin: 0; font-size: var(--ca-font-size-body1); font-weight: var(--ca-font-weight-semibold); color: var(--ca-text-primary); }
  .ca-email-builder__scroll { overflow-x: auto; border: var(--ca-border-width) solid var(--ca-outline-subtle); border-radius: var(--ca-radius-md); background: var(--ca-surface-sunken); }
  /* The width mail clients draw is 600 px: the frame keeps it, the box scrolls when the window is narrower. */
  .ca-email-builder__frame { --ca-email-width: 600px; --ca-email-paper: rgb(255 255 255); display: block; width: var(--ca-email-width); max-width: none; height: var(--ca-email-h); margin-inline: auto; border: 0; background: var(--ca-email-paper); }
  @container (min-width: 70rem) {
    .ca-email-builder { grid-template-columns: minmax(0, 1fr) auto; align-items: start; }
    .ca-email-builder__view { position: sticky; top: var(--ca-space-4); }
  }
}
</style>
