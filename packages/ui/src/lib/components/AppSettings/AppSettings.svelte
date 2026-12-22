<script lang="ts">
  import './app-settings.css';
  import { pageTitleClass } from '../AppShell/shell-bar.svelte.js';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { PageAsideProps } from '../../utils/aside.js';
  import AsideSplit from '../AsideSplit/AsideSplit.svelte';
  import { useMessages } from '../../i18n/state.svelte.js';
  import { appSettings } from '../../i18n/groups/appSettings.js';
  import PageBack from '../PageShell/PageBack.svelte';
  import '../page-title.css';
  /**
   * AppSettings: settings/preferences page layout.
   *
   * ┌──────────────────────────────────────────────────────────────┐
   * │  Settings                                  [Save changes]    │  header
   * ├────────────┬─────────────────────────────────────────────────┤
   * │            │                                                  │
   * │  General   │  ┌─ Workspace ─────────────────────────────┐    │
   * │  Notifs    │  │  Name ________  Slug ___________         │    │  body
   * │  Members   │  └──────────────────────────────────────────┘    │
   * │  Security  │                                                   │
   * │            │  ┌─ Danger Zone ────────────────────────────┐    │
   * │            │  │  Delete workspace             [Delete]    │    │
   * │            │  └──────────────────────────────────────────┘    │
   * └────────────┴─────────────────────────────────────────────────┘
   *
   * Behavior:
   * - The right-hand content takes ALL the available width, with no max-width on the container.
   *   FormSection, not AppSettings, controls the maximum width of fields.
   * - Left nav: fixed, does not scroll.
   * - Right-hand content: the only block that scrolls.
   * - Header: pinned to the top.
   *
   * Minimal usage, with internally managed state:
   *
   *   <AppSettings title="Settings" tabs={TABS}>
   *     {#snippet actions()}<Button onclick={save}>Save</Button>{/snippet}
   *     {#snippet children(tab)}
   *       {#if tab === 'general'}
   *         <FormSection title="Workspace">
   *           <TextField label="Name" bind:value={name} />
   *         </FormSection>
   *       {/if}
   *     {/snippet}
   *   </AppSettings>
   *
   * With external control (bind:activeTab):
   *
   *   <AppSettings tabs={TABS} bind:activeTab={tab} onTabChange={handleChange}>
   *     {#snippet children(tab)}…{/snippet}
   *   </AppSettings>
   */
  import type { IconComponent } from '../../types.js';
  import type { PageIconProps } from '../PageShell/page-icon.js';
  import IconTile from '../IconTile/IconTile.svelte';
  import type { Snippet } from 'svelte';
  import { provideSectionHeadingLevel } from '../PageShell/heading-context.js';
  const t = useMessages(appSettings);
  // The page <h1> is rendered above; titles inside the page default to <h2>.
  provideSectionHeadingLevel();

  interface SettingsTab {
    value:   string;
    label:   string;
    icon?:   IconComponent;
    badge?:  number;
    /** Renders the item in error/danger color */
    danger?: boolean;
  }

  /** Other attributes go to the root `<div>`. */
  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'class' | 'children'>, PageAsideProps, PageIconProps {
    title?:        string;
    description?:  string;
    tabs:          SettingsTab[];
    /** Initial active tab. Defaults to first tab's value. */
    defaultTab?:   string;
    /** Bindable for external control. If omitted, state is managed internally. */
    activeTab?:    string;
    /** Optional callback when tab changes */
    onTabChange?:  (value: string) => void;
    /** Top-right slot: save / cancel buttons */
    actions?:      Snippet;
    /** Renders the standard back link before the title. */
    backHref?:     string;
    /** Accessible name of the back link. Default: 'Back' (localized). */
    backLabel?:    string;
    /** Runs when the back link is clicked, before it navigates. Call `e.preventDefault()` to take over. */
    onback?:       (e: MouseEvent) => void;
    /**
     * Inside a page that already has its own gutter and header (a `PageShell`): no header of its
     * own and no horizontal or top page padding, so the content aligns with the shell's.
     */
    embedded?:     boolean;
    class?:        string;
    /** Receives the active tab value as its first argument */
    children?:     Snippet<[string]>;
  }

  let {
    title,
    description,
    icon,
    tone,
    tabs,
    defaultTab,
    activeTab = $bindable(defaultTab ?? tabs[0]?.value ?? ''),
    onTabChange,
    actions,
    backHref,
    backLabel,
    onback,
    embedded = false,
    aside,
    asideLabel,
    asideWidth, asideKind, stickyOffset, contentReady,
    class: className = '',
    children,
    ...rest
  }: Props = $props();
  const titleClass = pageTitleClass();

  function selectTab(value: string) {
    activeTab = value;
    onTabChange?.(value);
  }
</script>

<div {...rest} class={['ca-app-settings', className, { 'ca-app-settings--embedded': embedded }]}>

  <!-- ── Header ─────────────────────────────────────────────────── -->
  {#if !embedded && (title || description || actions || backHref)}
    <div class="ca-app-settings__header">
      {#if backHref}<div class="ca-app-settings__leading"><PageBack href={backHref} label={backLabel} {onback} /></div>{/if}
      {#if icon}<IconTile {icon} {tone} class={titleClass(title)} />{/if}
      <div class="ca-app-settings__meta">
        {#if title}<h1 class={['ca-app-settings__title', titleClass(title)]}>{title}</h1>{/if}
        {#if description}<p class="ca-app-settings__desc">{description}</p>{/if}
      </div>
      {#if actions}
        <div class="ca-app-settings__actions">{@render actions()}</div>
      {/if}
    </div>
  {/if}

  <!-- ── Body ───────────────────────────────────────────────────── -->
  <div class="ca-app-settings__body">

    <!-- Left nav: does not scroll -->
    <div class="ca-app-settings__nav" aria-label={t().appSettings.navigation} role="tablist">
      {#each tabs as tab}
        {@const active = tab.value === activeTab}
        <button
          type="button"
          class={['ca-app-settings__nav-item', { active, danger: tab.danger }]}
          role="tab"
          aria-selected={active}
          onclick={() => selectTab(tab.value)}
        >
          {#if tab.icon}
            {@const Icon = tab.icon}
            <Icon
              size={15}
              stroke-width={active ? 2.2 : 1.6}
              class="ca-app-settings__nav-icon"
            />
          {/if}
          <span class="ca-app-settings__nav-label">{tab.label}</span>
          {#if tab.badge != null}
            <span class="ca-app-settings__nav-badge">{tab.badge}</span>
          {/if}
        </button>
      {/each}
    </div>

    <!-- Right-hand content: the only block that scrolls -->
    <div class="ca-app-settings__content" role="tabpanel" aria-label={t().appSettings.content}>
      {#if aside}
        <AsideSplit {aside} asideLabel={asideLabel ?? t().appSettings.aside} {asideWidth} {asideKind} {stickyOffset} {contentReady} asideClass="ca-app-settings__aside">
          {@render children?.(activeTab)}
        </AsideSplit>
      {:else}
        {@render children?.(activeTab)}
      {/if}
    </div>

  </div>
</div>
