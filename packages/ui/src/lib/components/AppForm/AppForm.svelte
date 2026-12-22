<script lang="ts">
  import './app-form.css';
  import { pageTitleClass } from '../AppShell/shell-bar.svelte.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import '../page-title.css';
  import type { PageAsideProps } from '../../utils/aside.js';
  import AsideSplit from '../AsideSplit/AsideSplit.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appForm } from '../../i18n/groups/appForm.js';
  /**
   * AppForm: page-level form layout.
   *
   * ┌──────────────────────────────────────────────────────────────┐
   * │  [←]  New User                                               │  header
   * │        Fill in the details below.                            │
   * ├──────────────────────────────────────────────────────────────┤
   * │                                                              │
   * │  ┌─ Account ──────────────────────────────────────────────┐  │
   * │  │  Name ______________   Email _______________________    │  │  body (scroll)
   * │  └────────────────────────────────────────────────────────┘  │
   * │                                                              │
   * ├──────────────────────────────────────────────────────────────┤
   * │  [Cancel]                              [Save changes]        │  footer (sticky)
   * └──────────────────────────────────────────────────────────────┘
   *
   * Minimal usage:
   *
   *   <AppForm title="New User">
   *     <FormSection title="Account">
   *       <TextField label="Name" bind:value={name} />
   *       <TextField label="Email" type="email" bind:value={email} />
   *     </FormSection>
   *     {#snippet footer()}
   *       <Button variant="ghost" href="/users">Cancel</Button>
   *       <Button variant="filled" onclick={save}>Save</Button>
   *     {/snippet}
   *   </AppForm>
   */
  import type { Snippet } from 'svelte';
  import type { PageIconProps } from '../PageShell/page-icon.js';
  import IconTile from '../IconTile/IconTile.svelte';
  import PageBack from '../PageShell/PageBack.svelte';
  import { provideSectionHeadingLevel } from '../PageShell/heading-context.js';
  const t = useMessages(appForm);

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children'>, PageAsideProps, PageIconProps {
    title?:       string;
    description?: string;
    /** Convenience prop: renders a back-arrow button linking to this href.
     *  Ignored when a `leading` snippet is provided. */
    backHref?:    string;
    /** Accessible label for the auto-rendered back button. Default: 'Back' */
    backLabel?:   string;
    /** Runs when the back link is clicked, before it navigates. Call `e.preventDefault()` to take over
     *  (a history-aware `back(fallback)` from `@codeatlasdev/ui/kit`). */
    onback?:      (e: MouseEvent) => void;
    /** Left side of header: back button, breadcrumb.
     *  When present, overrides backHref. */
    leading?:     Snippet;
    /** Right side of header: status chip, secondary actions */
    trailing?:    Snippet;
    /** Sticky bottom bar: cancel / save / delete */
    footer?:      Snippet;
    /**
     * Inside a page that already has its own gutter and header (a `PageShell`): no header of its
     * own and no horizontal or top page padding, so the form aligns with the shell's content.
     */
    embedded?:    boolean;
    class?:       string;
    children?:    Snippet;
  }

  // The page <h1> is rendered above; titles inside the form default to <h2>.
  provideSectionHeadingLevel();

  let {
    title,
    description,
    icon,
    tone,
    backHref,
    backLabel,
    onback,
    leading,
    trailing,
    footer,
    embedded = false,
    aside,
    asideLabel,
    asideWidth, asideKind, stickyOffset, contentReady,
    class: className = '',
    children,
    ...rest
  }: Props = $props();
  const titleClass = pageTitleClass();

  /** True when the header row should be rendered */
  const showHeader = $derived(
    !embedded && !!(title || description || leading || trailing || backHref),
  );
</script>

<div {...rest} class={['ca-app-form', className, { 'ca-app-form--embedded': embedded }]}>

  <!-- Header: full-width bg, content centered by --af-max -->
  {#if showHeader}
    <div class="ca-app-form__header">
      <div class="ca-app-form__header-inner">
        {#if leading}
          <div class="ca-app-form__leading">{@render leading()}</div>
        {:else if backHref}
          <div class="ca-app-form__leading">
            <PageBack href={backHref} label={backLabel} {onback} />
          </div>
        {/if}
        {#if icon}<IconTile {icon} {tone} class={titleClass(title)} />{/if}
        <div class="ca-app-form__meta">
          {#if title}<h1 class={['ca-app-form__title', titleClass(title)]}>{title}</h1>{/if}
          {#if description}<p class="ca-app-form__desc">{description}</p>{/if}
        </div>
        {#if trailing}
          <div class="ca-app-form__trailing">{@render trailing()}</div>
        {/if}
      </div>
    </div>
  {/if}

  <!-- Body: the only scrollable block -->
  <div class="ca-app-form__body">
    {#if aside}
      <AsideSplit {aside} asideLabel={asideLabel ?? t().appForm.aside} {asideWidth} {asideKind} {stickyOffset} {contentReady} asideClass="ca-app-form__aside">
        <div class="ca-app-form__inner">
          {@render children?.()}
        </div>
      </AsideSplit>
    {:else}
      <div class="ca-app-form__inner">
        {@render children?.()}
      </div>
    {/if}
  </div>

  <!-- Sticky footer with glass blur -->
  {#if footer}
    <div class="ca-app-form__footer" data-ca-blur="chrome-layer" role="toolbar" aria-label={t().appForm.actions}>
      <div class="ca-app-form__footer-inner">
        {@render footer()}
      </div>
    </div>
  {/if}

</div>
