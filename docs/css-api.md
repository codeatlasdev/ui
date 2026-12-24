# Public CSS API: `ca-*` classes

> **Renaming or removing any class listed here is a breaking change** (requires a major/minor release with a changelog note). Consuming apps use these classes as CSS targets, so they are a public contract alongside component props. Component CSS lives in `@layer ca.components`, so a plain unlayered app rule with the same single-class selector (`.ca-btn:disabled { ... }`) overrides the kit: no doubled classes, no `!important` (see `getting-started/theming`).

`--ca-*` `--ca-<component>-<property>` `--ca-<component>-<size|part>-<property>` `.ca-*` `@keyframes` `API.md` `Data attributes` `Internal` `Parts` `Variables` `ca-block--modifier` `ca-block__element` `ca-x-` `codeatlas-ui workarounds --strict` `dist/components.json` `dist/parts.json` `list_parts` `packages/ui/scripts/build-manifest.ts` `packages/ui/src/lib/styles/tokens.css` `styling` `packages/ui/tests/packaging/styling-parts.slow.ts`

First generated from `grep -o 'ca-[a-z0-9_-]*'` over `packages/ui/src/lib/components/<Component>/`, now kept by hand and checked by `packages/ui/tests/packaging/css-api-drift.slow.ts` (#1308): every stable part the manifest reads from a component's CSS (the extraction behind `dist/parts.json` and `list_parts`) must be listed in a section whose heading names the component or its folder, and every class listed here must still exist in the library. When you add or rename a class, update its section in the same change. Some listed names may be `@keyframes` or internal identifiers (e.g. `ca-accordion-down`) rather than classes; treat them as stable to be safe.

---

## MatrixGrid

`.ca-matrix`

## CheckboxGroup

`.ca-checkbox-group` `.ca-checkbox-group__reason` `.ca-radio-group--list` `.ca-checkbox-group-box` `.ca-checkbox-group__label` `.ca-checkbox-group__row` `.ca-checkbox-group__desc` `.ca-checkbox-group__facts` `.ca-checkbox-group__facts--cards` `.ca-checkbox-group__fact` `.ca-checkbox-group__name` `.ca-checkbox-group__about`

## AuthForm

`.ca-auth-form` `.ca-auth-form__fields` `.ca-auth-form__forgot` `.ca-auth-form__or` `.ca-auth-form__switch`

## PrintViewer

`.ca-print-viewer` (the `<dialog>`, with the `.ca-dialog` classes) `.ca-print-viewer__layout` `.ca-print-viewer__layout--panel` `.ca-print-viewer__panel` `.ca-print-viewer__stage` `.ca-print-viewer__page`

`--ca-print-paper` (the page, default white) is set on `.ca-print-viewer`, `--ca-print-page-width` on the page from `pageWidth`, `--ca-print-panel-width` on the two-column layout.

## Optical center of labels

The one-line label of `Button` (`.ca-btn__label`), `TabsTrigger` (`.ca-tabs-trigger__label`), `SegmentedControl`, `ToggleGroup`, `CodeTabs` (`.ca-codetabs__label`) and `Badge` (`.ca-badge__label`) trims its line box to the cap height and the baseline (`text-box: trim-both cap alphabetic`), then gives the same leading back on both sides: the label keeps one line of height and its capitals sit in the middle, in every font.

## Press answer

`--ca-press-scale` is how far a pressed control shrinks (`Button`, `Chip`, `ToggleGroup`, `TabsTrigger`, `BottomNav` icons, `IconButton`, the `DocsHeader` controls, `Checkbox`, `RadioGroup`, `Rating`). Unset, each keeps its own amount; `--ca-press-scale: 1` on `:root` turns the movement off.

## Accordion

`.ca-accordion` `.ca-accordion-down` `.ca-accordion-item` `.ca-accordion-item__body` `.ca-accordion-item__chevron` `.ca-accordion-item__content` `.ca-accordion-item__header` `.ca-accordion-item__text` `.ca-accordion-item__title` `.ca-accordion-item__trailing` `.ca-accordion-item__trigger` `.ca-accordion-up`

Variants are `[data-variant="boxed" | "flush"]` and `[data-divided]` on `.ca-accordion`.

## Alert

`.ca-alert` `.ca-alert--banner` `.ca-alert--error` `.ca-alert--info` `.ca-alert--success` `.ca-alert--warning` `.ca-alert__bar` `.ca-alert__body` `.ca-alert__close` `.ca-alert__content` `.ca-alert__icon` `.ca-alert__title`

`.ca-alert--quiet` `.ca-alert--tinted`: the `tone` prop. `--ca-alert-tint` (`0%` quiet to `100%` tinted, theme `components.alert.tone`).

## AlertDialog

`.ca-alert-dialog` `.ca-alert-dialog__actions` `.ca-dialog` `.ca-dialog--sm` `.ca-dialog__actions` `.ca-dialog__body` `.ca-dialog__description` `.ca-dialog__header` `.ca-dialog__title` `.ca-overlay`

## AppForm

`.ca-app-form` `.ca-app-form--embedded` `.ca-app-form__aside` `.ca-app-form__body` `.ca-app-form__desc` `.ca-app-form__footer` `.ca-app-form__footer-inner` `.ca-app-form__header` `.ca-app-form__header-inner` `.ca-app-form__inner` `.ca-app-form__leading` `.ca-app-form__meta` `.ca-app-form__title` `.ca-app-form__trailing` `.ca-shell__content`

## AppList

`.ca-app-list` `.ca-app-list--embedded` `.ca-app-list__actions` `.ca-app-list__body` `.ca-app-list__clear` `.ca-app-list__desc` `.ca-app-list__empty` `.ca-app-list__empty-msg` `.ca-app-list__footer` `.ca-app-list__header` `.ca-app-list__meta` `.ca-app-list__search` `.ca-app-list__sel-label` `.ca-app-list__spacer` `.ca-app-list__title` `.ca-app-list__toolbar` `.ca-app-list__toolbar-sep` `.ca-page-info` `.ca-search-field` `.ca-shell__content`

## AsideSplit

`.ca-aside-split` (the size container) `.ca-aside-split__grid` `.ca-aside-split__main` `.ca-aside-split__aside`

Side by side from 64rem of `.ca-aside-split`. The aside is sticky at `--ca-sticky-top` plus `--ca-aside-air` (default `var(--ca-space-4)`); a host that scrolls by itself (AppForm, AppSettings and PageFrame) sets both to `0px`.

## AppSettings

`.ca-app-settings` `.ca-app-settings--embedded` `.ca-app-settings__actions` `.ca-app-settings__aside` `.ca-app-settings__body` `.ca-app-settings__content` `.ca-app-settings__desc` `.ca-app-settings__header` `.ca-app-settings__leading` `.ca-app-settings__meta` `.ca-app-settings__nav` `.ca-app-settings__nav-badge` `.ca-app-settings__nav-icon` `.ca-app-settings__nav-item` `.ca-app-settings__nav-label` `.ca-app-settings__title` `.ca-shell__content`

## AppShell

`.ca-bottom-nav__btn--active` `.ca-bottom-nav__btn` `.ca-nav-more__empty` `.ca-nav-more__search` `.ca-shell__banner` `.ca-bottom-nav__dialog-close` `.ca-bottom-nav__dialog-head` `.ca-bottom-nav__dialog-title` `.ca-bottom-nav__dialog` `.ca-bottom-nav__icon` `.ca-bottom-nav__label` `.ca-bottom-nav__more-btn--active` `.ca-bottom-nav__more-btn` `.ca-bottom-nav__more-extra` `.ca-bottom-nav__more-icon` `.ca-bottom-nav__more-label` `.ca-bottom-nav__more` `.ca-bottom-nav` `.ca-main` `.ca-mobile-header--center` `.ca-mobile-header__inner` `.ca-mobile-header__leading` `.ca-mobile-header__title--custom` `.ca-mobile-header__title` `.ca-mobile-header__trailing` `.ca-mobile-header` `.ca-nav-item--active` `.ca-nav-item--grip` `.ca-nav-item__actions` `.ca-nav-item__badge` `.ca-nav-item__color` `.ca-nav-item__count` `.ca-nav-item__dot` `.ca-nav-item__grip` `.ca-nav-item__icon` `.ca-nav-item__label` `.ca-nav-item__leading` `.ca-nav-item__link` `.ca-nav-item__pip` `.ca-nav-item` `.ca-nav-list` `.ca-nav-module-badge--dot` `.ca-nav-module-badge` `.ca-panel__header` `.ca-panel__nav` `.ca-panel__resize--active` `.ca-panel__resize` `.ca-panel__title` `.ca-panel` `.ca-rail__bottom-sep` `.ca-rail__bottom` `.ca-rail__dock` `.ca-rail__icon--active` `.ca-rail__icon--labeled` `.ca-rail__icon` `.ca-rail__label` `.ca-rail__logo-mark` `.ca-rail__logo` `.ca-rail__pip` `.ca-rail__sep` `.ca-rail__top` `.ca-rail` `.ca-section__chevron--open` `.ca-section__chevron` `.ca-section__header` `.ca-section__label` `.ca-section__trigger` `.ca-section` `.ca-shell--fullscreen` `.ca-shell--no-bottom-nav` `.ca-shell--no-mobile-header` `.ca-shell--stage` `.ca-shell-brand` `.ca-shell__body` `.ca-shell__content` `.ca-shell__desktop-header` `.ca-shell__mobile-header` `.ca-shell__stage--hidden` `.ca-shell__stage` `.ca-shell` `.ca-sidebar` `.ca-stage-panel` `.ca-bottom-nav__more-li--group-start` `.ca-panel__close` `.ca-panel__footer` `.ca-panel__override` `.ca-rail__dock--down` `.ca-rail__dock--up` `.ca-rail__dock-wrap` `.ca-rail__li--group-start` `.ca-rail__menu` `.ca-rail__menu-item` `.ca-rail__menu-item--active` `.ca-rail__menu-label` `.ca-rail__scroll` `.ca-rail__scroll--down` `.ca-rail__scroll--up` `.ca-nav-more` `.ca-nav-more__title` `.ca-nav-more__text` `.ca-nav-more__desc` `.ca-nav-more__section` `.ca-nav-more__subtitle` `.ca-nav-more__list` `.ca-nav-more__row` `.ca-nav-more__icon` `.ca-nav-more__label` `.ca-nav-more__badge` `.ca-nav-more__end` `.ca-nav-more__chevron` `.ca-route-header__back` `.ca-route-header__media` `.ca-route-header__create` `.ca-sidenav` `.ca-sidenav__head` `.ca-sidenav__brand` `.ca-sidenav__toggle` `.ca-sidenav__toggle--rail` `.ca-sidenav__top` `.ca-sidenav__nav` `.ca-sidenav__group` `.ca-sidenav__group-trigger` `.ca-sidenav__group-icon` `.ca-sidenav__group-label` `.ca-sidenav__chevron` `.ca-sidenav__chevron--open` `.ca-sidenav__group-body` `.ca-sidenav__direct` `.ca-sidenav__foot` (`.ca-shell[data-ca-nav="sidebar"][data-ca-surface="inset|flush|floating"]`; `--ca-sidenav-bg`, `--ca-sidenav-edge`, `--ca-sidenav-width`)

`.ca-rail-group` `.ca-rail-group__list` `.ca-rail-icon` `.ca-rail-icon__badge` `.ca-rail-icon__pill` `.ca-rail-icon__tile` `.ca-rail-list`

`RailIcon` carries `[data-shape="squircle|circle|square"]`, `[data-indicator="pill|dot|none"]`, `[data-selected]`, `[data-unread]` and `[data-muted]` on `.ca-rail-icon`; the pill is 0 tall at rest, `--ca-rail-pill-h-dot` for unread, `--ca-rail-pill-h-hover` on hover and `--ca-rail-pill-h-selected` when selected. Scoped variables: `--ca-rail-tile` (tile size, default `--ca-space-10`), `--ca-rail-tile-radius` (the rounded shape, default `--ca-radius-lg`), `--ca-rail-pill-w`.

Tokens: `--ca-rail-width` (rail width, default `52px`; the content offset, `--ca-shell-inset-left` and the stage inset read it; prop `railWidth` sets it), `--ca-rail-item-h` (rail button height, default `var(--ca-space-10)`), `--ca-rail-icon` (rail glyph size, default `18px`), `--ca-rail-pip-w` and `--ca-rail-pip-h` (active pip, default `var(--ca-space-1)` by `var(--ca-space-4)`). `data-tone="error" | "warning" | "neutral"` on `.ca-nav-module-badge` (`NavModule.badgeTone`) and on `.ca-nav-item__badge` (`NavItem.badgeTone`); no attribute is the brand tone. Props `railSeparators={false}` and `mobileHeader={false}` remove the rail hairlines and the mobile header (`--ca-shell-inset-top: 0`). With the prop `mobileBreakpoint` set, `.ca-shell` carries `data-ca-shell="mobile" | "desktop"` (from a `matchMedia` at that width, after hydration); without it there is no attribute and the static 900px media query decides. With `scroll="document"`, `.ca-shell` carries `data-ca-scroll="document"`: the shell, `.ca-main`, `.ca-shell__body` and `.ca-shell__content` take natural height and stop clipping, `.ca-shell__desktop-header` and `.ca-shell__mobile-header` stick to the top, a stage is `position: fixed` within the insets, and `--ca-sticky-top` on `.ca-shell` equals `--ca-shell-inset-top`. `.ca-rail__dock` carries `data-ca-overflow="scroll|more"` (`more` with `railOverflow={RailMore}`); `.ca-rail__menu` is the More menu (a popover whose offsets are `--ca-rail-menu-x` and `--ca-rail-menu-b`, written by the shell); `.ca-panel__footer` is the `panelFooter` slot pinned to the end of the panel and `.ca-panel__override` the body of a `panelOverride`.

AppShell sliding markers (`slideMarkers()` from `@codeatlasdev/ui/motion`, which sets `data-ca-markers` on `<html>`): the rail pip `.ca-rail__pip` and the panel row pip `.ca-nav-item__pip` glide to the new row through a temporary `[data-ca-ghost="marker"]` element, and a module switch fades the panel list out and in through `[data-ca-ghost="panel"]` (8 px, 120 ms). The bottom bar draws one indicator on `.ca-bottom-nav::before`, moved by `--ca-nav-n` (tabs) and `--ca-nav-i` (active tab), up to 8 tabs; it is off until the app opts in. `data-indicator="pill"` (the `indicator` prop) draws it as a filled shape behind the tab instead, without the opt-in; its fill is `--ca-bottom-nav-indicator-bg`.

Top navigation, action bar, rail tooltip, context and large title (opt-in components): `.ca-top-nav` (the bar, `data-ca-blur-layer="chrome"`) `.ca-top-nav__brand` `.ca-top-nav__nav` `.ca-top-nav__slot` (holds `children` in place of `.ca-top-nav__nav`) `.ca-top-nav__list` `.ca-top-nav__link` `.ca-top-nav__link--active` `.ca-top-nav__dot` `.ca-top-nav__actions` `.ca-top-nav__ruler` (the hidden copy of every link the split is measured on) `.ca-top-nav__menu` `.ca-top-nav__menu-item` `.ca-top-nav__menu-label`; `.ca-action-bar` `.ca-action-bar__slot` `.ca-action-bar__list` `.ca-action-bar__ruler` `.ca-action-bar__fixed`; `.ca-rail-tip` `.ca-rail-tip__label` `.ca-rail-tip__description` (the `RailTooltip` layer); `.ca-shell-context` `.ca-shell-context__button` `.ca-shell-context__mark` `.ca-shell-context__text` `.ca-shell-context__label` `.ca-shell-context__caption` `.ca-shell-context__chevron` `.ca-shell-context__band` (the elevated band); `.ca-panel__context` (`AppShellLayout.context` at the top of the panel); `.ca-large-title` (the `LargeTitleHeader` wrapper, `data-title="hidden|shown"`, `data-ca-blur-layer="chrome"` once the page has scrolled). `data-ca-nav="top"` on `.ca-shell` (`navigation="top"`: the rail is hidden, `--ca-shell-inset-top` is the bar height). `data-elevated` on `.ca-shell-context`. Variable: `--ca-shell-title-size` (the size of the page `<h1>` of PageShell, AppList, AppForm and AppSettings under a `LargeTitleHeader` on a phone; default `--ca-font-size-h2`), `--ca-title-progress` (0 to 1, set inline on `.ca-large-title`: how far the page's `<h1>` has scrolled out of the content region; 0 at the top, 1 once it is gone).

`.ca-nav-item__shortcut` (the row's keycap) and `.ca-nav-item__description` (the second line where there is no hover).

`data-ca-page` on an app's element inside `.ca-shell__content` takes the whole region: no page gutter and no shell scroll (a map, a board).

`--ca-shell-gutter` (`0` or `1`, theme `components.page.gutter`): a page with no `PageShell` takes the page gutter.

`.ca-nav-item__shortcut` (the row's keycap) and `.ca-nav-item__description` (the second line where there is no hover).

`data-ca-page` on an app's element inside `.ca-shell__content` takes the whole region: no page gutter and no shell scroll (a map, a board).

`--ca-shell-gutter` (`0` or `1`, theme `components.page.gutter`): a page with no `PageShell` takes the page gutter.

`--ca-nav-brand` (`0%` to `100%`, theme `components.shell.tone`) mixes the current-place marks from neutral to brand.

## AudioPlayer

`.ca-audio` `.ca-audio--inherit` `.ca-audio--voice` `.ca-audio__bar` `.ca-audio__bar--played` `.ca-audio__error` `.ca-audio__meta` `.ca-audio__rate` `.ca-audio__scrub` `.ca-audio__wave`

Tokens: `--ca-audio-shade` (the scrim the `inherit` tone draws the play button and the rate chip with, default black).

## AuthLayout

`.ca-auth` `.ca-auth--right` `.ca-auth-card` `.ca-auth-card--plain` `.ca-auth-card__body` `.ca-auth-card__footer` `.ca-auth-card__header` `.ca-auth-card__subtitle` `.ca-auth-card__title` `.ca-auth-card__title--display` `.ca-auth-float` `.ca-auth__blob` `.ca-auth__blob--a` `.ca-auth__blob--b` `.ca-auth__blob--c` `.ca-auth__blobs` `.ca-auth__col` `.ca-auth__col--framed` `.ca-auth__col--start` `.ca-auth__header` `.ca-auth__logo` `.ca-auth__main` `.ca-auth__mark` `.ca-auth__mobile-brand` `.ca-auth__mobile-mark` `.ca-auth__mobile-name` `.ca-auth__name` `.ca-auth__panel` `.ca-auth__panel--bleed` `.ca-auth__panel-inner` `.ca-auth__slot`

Tokens: `--ca-auth-panel-bg` (any tone: overrides the panel background, a color or gradient) and `--ca-auth-panel-fg` (panel text base color; the slot's `--panel-*` vars derive from it). `data-panel-tone="auto|brand|flat|none"` on `.ca-auth` selects the tone (`none` paints nothing: the `panel` snippet owns the backdrop). `data-surface="frosted"` on `.ca-auth-card` (`AuthCard surface="frosted"`): fill, hairline, padding (`--ca-space-4`, `--ca-space-8` from 600px) and a glow from `--ca-auth-glow` (default the brand at 20%); the blur is `data-ca-blur="regular"`, and forced colors draw `Canvas` with a `CanvasText` border.

Tokens: `--ca-auth-panel-shade-top` and `--ca-auth-panel-shade-bottom` (the dark ends the default panel gradient mixes the brand with), `--ca-auth-blob-tint` (set on each `.ca-auth__blob--a|b|c`: the colour its blob mixes the brand with).

## AspectRatio

`.ca-aspect`

`--ca-aspect` (the ratio) is set inline from the `ratio` prop; `Image` writes the same property on `.ca-image--ratio` with `.ca-image--cover` or `.ca-image--contain`.

## AnimatedNumber (`@codeatlasdev/ui/motion`)

`.ca-animated-number`

While it counts, the root holds an `aria-hidden` span with the running number and a `.ca-sr-only` one with the final value. `liveFlash` (and `flash`) sets `data-ca-flash` for the 1.2 s of the flash and tints it with `--ca-live-flash-color` (default the brand at 30%). `celebrate()` draws on a `canvas[data-ca-confetti]` it removes when it ends.

## Avatar

`.ca-avatar` `.ca-avatar__fallback` `.ca-avatar__fallback--covered` `.ca-avatar__img` `.ca-avatar__ring` `.ca-avatar__status` `.ca-avatar__status--away` `.ca-avatar__status--busy` `.ca-avatar__status--offline` `.ca-avatar__status--online`. `data-speaking` on the root while `speaking`: the ring is an `.ca-avatar__ring` border whose `opacity` animates (forced colors: `Highlight`).

`--ca-avatar-palette` (`0%` neutral to `100%` name hue, theme `components.avatar.tone`).

## AvatarGroup

`.ca-avatar-group` `.ca-avatar-group__item` `.ca-avatar-group__more`

`--ca-avatar-group-overlap` (how far each avatar slides under the previous one; default 20% of the size) and `--ca-avatar-group-ring` (the colour of the 2px ring between avatars; default `--ca-bg-body`, set it to the surface the group sits on). The group writes `--ca-avatar-group-size` and `--ca-avatar-group-radius` inline from `size` and `shape`.

## Badge

`.ca-badge` `.ca-badge--brand` `.ca-badge--custom` `.ca-badge--danger` `.ca-badge--dot` `.ca-badge--error` `.ca-badge--info` `.ca-badge--inline` `.ca-badge--md` `.ca-badge--neutral` `.ca-badge--sm` `.ca-badge--subtle` `.ca-badge--success` `.ca-badge--warning` `.ca-badge__dot` `.ca-badge__label` `.ca-badge-wrapper`

`tone="custom"` sets `--ca-badge-custom` (the `color` prop) on `.ca-badge--custom`; fill, label and subtle tint derive from it. Inline pill tokens (set on the pill or an ancestor): `--ca-badge-h` (height; default 20px `sm`, 24px `md`), `--ca-badge-font-size`, `--ca-badge-weight` (default medium), `--ca-badge-border` (a `border` shorthand; default none). The anchored count (`count`, on a `.ca-badge-wrapper`) carries `data-ca-indicator` (it marks the control, it is not its label: the `optical-center` check skips it) and its digits sit in `.ca-badge__label`, trimmed to the cap height like every control label (#1841).

`.ca-badge--count`: the anchored count with no `color` (it also keeps `.ca-badge--brand`). `--ca-badge-count-brand` (`0%` to `100%`, theme `components.badge.countTone`), `--ca-badge-indicator-size`, `--ca-badge-indicator-offset`, `--ca-badge-indicator-font-size`, `--ca-badge-indicator-weight`. A new count pops in from `--ca-badge-count-from` (a scale, default `0.6`; `1` turns it off).

## Box


`.ca-box`

## Boundary

`.ca-boundary` `.ca-boundary__cards` `.ca-boundary__list` `.ca-boundary__loading` `.ca-boundary__record-row` `.ca-boundary__stale`

`.ca-boundary` (#1590) is the region of a `createResource`: `data-state` is `loading`, `ready`, `empty`, `error` or `idle` and `aria-busy` is set while a load runs. `.ca-boundary__loading` holds the skeleton from the first frame and is `visibility: hidden` until `delay` (`data-shown`). Scoped variables read from any ancestor, with these fallbacks: `--ca-boundary-row` (`3rem`, height of a list or record row), `--ca-boundary-gap` (`--ca-space-2`), `--ca-boundary-card` (`10rem`); give the content the same variables so the swap shifts nothing.

## BrandMark

`.ca-brand-mark` `.ca-brand-mark__glyph` `.ca-brand-mark__scan`

`[data-mood="idle|printing|scanning|breathing|pulse"]` on `.ca-brand-mark`; each glyph carries `[data-role="letter|bar"]`, `[data-order]`, `[data-tone="ink|spark"]` and `[data-last]` (the last glyph of its role). Tokens: `--ca-brand-mark-size` (width, set from `size`), `--ca-glyph-rank` (position of the glyph among those of its role, set inline: the animation delay is derived from it). The `scanning` line `.ca-brand-mark__scan` exists only in that mood.

## PrintMark

`.ca-print-mark` `.ca-print-mark__bar`

Each bar carries `[data-role="bar"]` and `[data-order]`. Tokens: `--ca-print-mark-size` (width, set from `size`), `--ca-glyph-rank` (position of the bar, set inline: the delay is rank times 0.12 s).

## Breadcrumb

`.ca-breadcrumb` `.ca-breadcrumb__current` `.ca-breadcrumb__item` `.ca-breadcrumb__link` `.ca-breadcrumb__list` `.ca-breadcrumb__sep`

## Button

`.ca-btn` `.ca-btn--destructive` `.ca-btn--filled` `.ca-btn--full-width` `.ca-btn--ghost` `.ca-btn--glass` `.ca-btn--lg` `.ca-btn--between` `.ca-btn--start` `.ca-btn--danger` `.ca-btn--loading` `.ca-btn--md` `.ca-btn--neutral` `.ca-btn--outlined` `.ca-btn--sm` `.ca-btn__leading` `.ca-btn__label` `.ca-btn__trailing` `.ca-btn__trailing--hint` `.ca-icon-btn` `.ca-icon-btn--danger` `.ca-icon-btn--filled` `.ca-icon-btn--glass` `.ca-icon-btn--lg` `.ca-icon-btn--loading` `.ca-icon-btn--md` `.ca-icon-btn--neutral` `.ca-icon-btn--outlined` `.ca-icon-btn--round` `.ca-icon-btn--sm` `.ca-icon-btn--text` `.ca-spinner__arc` `.ca-spinner__track`

Tokens: `--ca-btn-shade` (the dark the destructive hover and the pressed inset shadow mix with, default black).

`.ca-btn--brand` `.ca-icon-btn--brand`: `tone="brand"` on outlined and ghost. `--ca-btn-secondary-brand` (`0%` to `100%`, theme `components.button.tone`) mixes outlined and ghost from neutral to brand.

## ButtonGroup

`.ca-btn-group` (`min-width: 0`, so inside a flex row it shrinks below its buttons); `data-orientation="horizontal|vertical"` on the root. Members are its direct children (`.ca-btn`, `.ca-icon-btn`), which lose their inner corner radius and overlap by one `--ca-border-width`; the hovered, open or `:focus-visible` member gets `z-index` 1 or 2.

## Toolbar

`.ca-toolbar` (`role="toolbar"`, a wrapping flex row; `--ca-toolbar-gap`, default `--ca-space-2`). It sets `--ca-field-width: auto` on itself, so fields inside size to their content. `--ca-field-width` (root width of a field, written by the `width` prop; default `100%`) and `--ca-field-min-width` (default `0`) are the sizing contract of TextField, Select, Combobox, NumberField, ColorField and the date fields. `.ca-toolbar-spacer` (a utility) pushes what follows to the end. `data-overflow="wrap|scroll|menu"` on the root is the `overflow` prop (`wrap` is the default). `scroll`: one line, `overflow-x: auto`, no scrollbar drawn, items `flex: none` (not the spacer), and `calc(var(--ca-border-width-focus) + var(--ca-focus-ring-offset))` of padding (taken back with a negative margin) so focus rings are not clipped. `menu`: one line; `.ca-toolbar__more` wraps the "More" `IconButton` (`ca-icon-btn`) and is shown (`data-shown`) only while an item is hidden; a hidden item carries `data-overflowed` and `display: none` (it stays in the DOM, and its menu entry clicks it). On an item, `data-priority="primary"` keeps it in the row and `data-overflow="Label"` names its menu entry (default: `aria-label`, then its text). Only a `button`/`a[href]` child, or a child with `data-overflow` that holds one, moves; a `ButtonGroup`, a field and a spacer always stay in the row.

## CenteredPage

`.ca-centered` (the `<main id="main" tabindex="-1">`; `data-surface="base|mesh"`), `.ca-centered__brand` (the optional brand link), `.ca-centered__column` (width `min(100%, var(--ca-centered-width))`, set from `maxWidth`). Height is `--ca-vh`, padding is `max(--ca-space-5, safe area)` on all four sides.
## Card


`.ca-card` `.ca-card--flush` `.ca-card--full` `.ca-card__header` `.ca-card__header-actions` `.ca-card__title` `.ca-card__heading` `.ca-card__description` (title and description)

Tokens: `--ca-card-disabled-opacity` (a card with `onclick`, disabled), `--ca-block-title-min` (the width a title with a description keeps before the actions drop, also `Section`).

`.ca-section__header` `.ca-section__heading` `.ca-section__title` `.ca-section__description` `.ca-section__header-actions`: the header of `Section`; `--ca-section-title-size`, `--ca-section-header-gap`

## CornerAssistant

`.ca-corner` (fixed to a bottom corner, `data-side="left|right"`, `pointer-events: none`), `.ca-corner__character` (`data-walking` while the walk runs; a `<button>` with `onactivate`, whose walk pauses on hover and focus), `.ca-corner__bubble` (`role="status"`), `.ca-corner__bubble-text`, `.ca-corner__close`, `.ca-corner__slot` (the bubble and its close button). Tokens: `--ca-corner-size` (character box, default `4rem`), `--ca-corner-walk` (walk distance, default `1.5rem`). Sits above `--ca-shell-inset-bottom` and hides under `:root[data-ca-keyboard]`. The walk is `@keyframes ca-corner-walk`, inside `prefers-reduced-motion: no-preference`.

## ChartCard

`.ca-chart-card` `.ca-chart-card__body` `.ca-chart-card__description` `.ca-chart-card__dot` `.ca-chart-card__empty` `.ca-chart-card__legend` `.ca-chart-card__legend-item` `.ca-chart-card__skeleton` `.ca-chart-card__state`

The body carries `[data-status="ready|loading|empty|error"]`. Tokens: `--ca-chart-card-h` (body height, set from `height`), `--ca-chart-card-dot` (colour of one legend dot).

## ChartScope

`.ca-chart-scope` (`@codeatlasdev/ui/charts`): the element whose theme tokens the charts below it read (a `data-theme-scope` or `data-preset` island).

## Checkbox

`.ca-checkbox` `.ca-checkbox-wrapper` `.ca-checkbox__indicator` `.ca-checkbox__input` `.ca-checkbox__label` `.ca-checkbox__label--disabled`

## Carousel

`.ca-carousel` `.ca-carousel__controls` `.ca-carousel__dot` `.ca-carousel__dots` `.ca-carousel__item` `.ca-carousel__nav` `.ca-carousel__next` `.ca-carousel__play` `.ca-carousel__prev` `.ca-carousel__track` `.ca-carousel__viewport`

`--ca-carousel-per-view` (slides visible at once) is set inline from `perView`; `aria-current="true"` marks the current `.ca-carousel__dot`.

## Chip

`.ca-chip` `.ca-chip--brand` `.ca-chip--custom` `.ca-chip__count` `.ca-chip__hint` `.ca-chip--error` `.ca-chip--info` `.ca-chip--interactive` `.ca-chip--lg` `.ca-chip--selected` `.ca-chip--sm` `.ca-chip--success` `.ca-chip--warning` `.ca-chip__delete` `.ca-chip__icon` `.ca-chip__label`

Tokens: `--ca-chip-shade` (the dark the status text colours mix with when the theme has no `--ca-semantic-*-fg`, default black).

## ChipRow

`.ca-chip-row` `.ca-chip-row--fade` `.ca-chip-row--lg` `.ca-chip-row--sm` `.ca-chip-row--wrap`

Tokens: `--ca-chip-row-h` (height of the row's chips; `md` by default, `sm` or `lg` with `size`).

## ChipGroup

`.ca-chip-group` `.ca-chip-group__check` `.ca-chip-group__chip` `.ca-chip-group__hint` `.ca-chip-group__hint--error` `.ca-chip-group__input` `.ca-chip-group__label` `.ca-chip-group__list` `.ca-chip-group__req` `.ca-chip-group__text`

State attributes on `.ca-chip-group__chip`: `data-state="checked|unchecked"`, `data-disabled`; on the root: `data-invalid`, `data-disabled`. The list is a 3-column grid below 600px and a wrapping flex row from 600px.

## ClampedText

`.ca-clamped-text` `.ca-clamped-text__content` `.ca-clamped-text__toggle`

`data-state="collapsed|expanded"` on `.ca-clamped-text`. `.ca-clamped-text__content` is clamped to `lines` while collapsed; `.ca-clamped-text__toggle` is rendered only when the text overflows. Two internal `ca-x-*` classes, set for one measurement while expanded and on the ancestors during the two frames of an expansion, are not hooks.

## CodeSnippet

`.ca-code-snippet` `.ca-code-snippet__copy` `.ca-code-snippet__lang` `.ca-code-snippet__title` `.ca-code-snippet__pre` `.ca-code-snippet__pre--raw` `.ca-code-snippet__toolbar`

Tokens: `--ca-code-snippet-comment-light` (the comment colour in light mode where the theme's own comment colour is below 4.5:1).

## ColorField

`.ca-color-field` `.ca-color-field__contrast` `.ca-color-field__eyedropper` `.ca-color-field__level` `.ca-color-field__native` `.ca-color-field__pick` `.ca-color-field__popover` `.ca-color-field__ratio` `.ca-color-field__swatch`

Contrast state is exposed as `[data-pass]` and `[data-level]` on `.ca-color-field__contrast`. The swatch is the picker (`.ca-color-field__pick` holds `.ca-color-field__swatch`, sized by `--ca-color-field-swatch-size`); `.ca-color-field__eyedropper` renders only where the browser has `EyeDropper`.

## ColorPicker

`.ca-color-picker` `.ca-color-picker__alpha` `.ca-color-picker__area` `.ca-color-picker__slice` `.ca-color-picker__hue` `.ca-color-picker__thumb` `.ca-color-picker__track`

`[data-disabled]` on the root, `[data-dragging]` on the area. Tokens: `--ca-color-picker-width`, `--ca-color-picker-gap`, `--ca-color-picker-radius`, `--ca-color-picker-ratio`, `--ca-color-picker-track-height`, `--ca-color-picker-thumb-size`. With `ColorField picker` the popover content also carries `.ca-color-field__popover` (`--ca-color-field-popover-width`).

Tokens: `--ca-color-picker-thumb-ring` (the ring of the thumb, default white), `--ca-color-picker-hue-ramp` (the gradient of the hue track).

## Collapsible

`.ca-collapsible` `.ca-collapsible__actions` `.ca-collapsible__body` `.ca-collapsible__chevron` `.ca-collapsible__content` `.ca-collapsible__count` `.ca-collapsible__heading` `.ca-collapsible__title` `.ca-collapsible__trigger` `.ca-slide-down` `.ca-slide-up`

Variants are `[data-variant="boxed" | "flush"]`, `[data-divided]` and `[data-density="compact" | "comfortable"]` on `.ca-collapsible`. The root is a grid: `.ca-collapsible__heading` (an `h2` to `h6` with `headingLevel`, else a `div`) around the trigger, `.ca-collapsible__actions` beside it (outside the button), the content spanning the row below. `.ca-collapsible__count` is inside the trigger, after the title. Token: `--ca-collapsible-body-padding` (the body's padding; default by density and variant).

## Combobox

`.ca-combobox__chevron` `.ca-combobox__chip` `.ca-combobox__chips` `.ca-combobox__content` `.ca-combobox__empty` `.ca-combobox__group-label` `.ca-combobox__group` `.ca-combobox__hint--error` `.ca-combobox__hint` `.ca-combobox__inline` `.ca-combobox__input` `.ca-combobox__item--create` `.ca-combobox__item--virtual` `.ca-combobox__item-check` `.ca-combobox__item-description` `.ca-combobox__item-label` `.ca-combobox__item-text` `.ca-combobox__item` `.ca-combobox__label` `.ca-combobox__panel--sheet` `.ca-combobox__panel` `.ca-combobox__refusal` `.ca-combobox__req` `.ca-combobox__retry` `.ca-combobox__search-wrap` `.ca-combobox__sheet` `.ca-combobox__spacer` `.ca-combobox__status--error` `.ca-combobox__status` `.ca-combobox__trigger-count` `.ca-combobox__trigger-label` `.ca-combobox__trigger` `.ca-combobox__viewport--virtual` `.ca-combobox__viewport` `.ca-combobox--error` `.ca-combobox--lg` `.ca-combobox--multiple` `.ca-combobox--sm` `.ca-combobox` `.ca-validity-proxy`

`loadOptions` marks the listbox `aria-busy`; with `virtualize`, `--ca-cb-row` is the fixed row height (36px, `--ca-touch-target` on a coarse pointer) and a row sits at `--ca-cb-top` rows from the top of `.ca-combobox__spacer`.

Tokens: `--ca-combobox-max-height` (the list scrolls past it, default `240px`).

## CommandPalette

`.ca-cmd-dialog` `.ca-cmd-empty` `.ca-cmd-error` `.ca-cmd-group__label` `.ca-cmd-group` `.ca-cmd-item--active` `.ca-cmd-item--danger` `.ca-cmd-item__shortcut` `.ca-cmd-item__description` `.ca-cmd-item__icon` `.ca-cmd-item__label` `.ca-cmd-item__module` `.ca-cmd-item` `.ca-cmd-list` `.ca-cmd-loading` `.ca-cmd-overlay` `.ca-cmd-search__hint` `.ca-cmd-search__icon` `.ca-cmd-search__input` `.ca-cmd-search__spinner` `.ca-cmd-search` `.ca-cmd-slide-in` `.ca-cmd-slide-out` `.ca-cmd-trigger__kbd` `.ca-cmd-trigger__label` `.ca-cmd-trigger`

Tokens: `--ca-palette-width` (widest the palette grows, default `560px`).

## Container


`.ca-container`

## ContextMenu

`.ca-contextmenu`

## DictationButton

`.ca-dictation` `.ca-dictation__error`. It carries `[data-listening]` while it hears.

## FindBar

`.ca-find` `.ca-find__count` `.ca-find__input`. Highlights are `::highlight(ca-find)` and `::highlight(ca-find-current)`.

## Chat blocks (ToolCallCard, ApprovalCard, RiskBadge, Reasoning, Sources, InlineCitation, PromptSuggestions, ChatThreadList, StreamControls, ChatError, MessageFeedback, MessageRow, ReactionBar, MessageComposer, ComposerReply, ComposerAttachment, TypingIndicator)

`.ca-approval` `.ca-approval__actions` `.ca-approval__details` `.ca-approval__failed` `.ca-approval__head` `.ca-approval__outcome` `.ca-approval__reason` `.ca-approval__summary` `.ca-chat-error` `.ca-chat-error__text` `.ca-citation` `.ca-feedback` `.ca-feedback__btn` `.ca-feedback__rate` `.ca-feedback__reasons` `.ca-reasoning` `.ca-reasoning__shimmer` `.ca-risk` `.ca-sources` `.ca-sources__body` `.ca-sources__host` `.ca-sources__item` `.ca-sources__list` `.ca-sources__n` `.ca-sources__text` `.ca-sources__title` `.ca-stream` `.ca-suggestion` `.ca-suggestions` `.ca-threads` `.ca-threads__actions` `.ca-threads__edit` `.ca-threads__group` `.ca-threads__input` `.ca-threads__list` `.ca-threads__none` `.ca-threads__row` `.ca-threads__spin` `.ca-toolcall--line` `.ca-toolcall` `.ca-toolcall--awaiting_approval` `.ca-toolcall--done` `.ca-toolcall--error` `.ca-toolcall--running` `.ca-toolcall__approval` `.ca-toolcall__error` `.ca-toolcall__head` `.ca-toolcall__icon` `.ca-toolcall__label` `.ca-toolcall__names` `.ca-toolcall__output` `.ca-toolcall__result` `.ca-toolcall__spin` `.ca-toolcall__state` `.ca-toolcall__time` `.ca-toolcall__still` `.ca-toolcall__tech` `.ca-toolcall__toggle` `.ca-tooltrace` `.ca-tooltrace__chevron` `.ca-tooltrace__current` `.ca-tooltrace__icon` `.ca-tooltrace__meta` `.ca-tooltrace__steps` `.ca-tooltrace__summary`

`ToolCallCard` carries `[data-state="pending" | "running" | "awaiting_approval" | "done" | "error" | "cancelled"]` (`ToolTrace` too); `ApprovalCard` carries `[data-outcome="pending" | "approved" | "denied" | "partial"]`.

`.ca-attach` `.ca-attach--error` `.ca-attach__bar` `.ca-attach__meta` `.ca-attach__name` `.ca-attach__remove` `.ca-attach__sub` `.ca-attach__sub--error` `.ca-attach__thumb` `.ca-composer` `.ca-composer__btn` `.ca-composer__btn--send` `.ca-composer__caret` `.ca-composer__count` `.ca-composer__count--low` `.ca-composer__end` `.ca-composer__field` `.ca-composer__footer` `.ca-composer__grow` `.ca-composer__grow-in` `.ca-composer__input` `.ca-composer__list` `.ca-composer__note` `.ca-composer__opt` `.ca-composer__opt-hint` `.ca-composer__opt-label` `.ca-composer__row` `.ca-composer__strip` `.ca-msg-row` `.ca-msg-row--compact` `.ca-msg-row__actions` `.ca-msg-row__author` `.ca-msg-row__body` `.ca-msg-row__edited` `.ca-msg-row__gutter` `.ca-msg-row__gutter-time` `.ca-msg-row__head` `.ca-msg-row__main` `.ca-msg-row__reactions` `.ca-msg-row__reply` `.ca-msg-row__reply--button` `.ca-msg-row__retry` `.ca-msg-row__state` `.ca-msg-row__time` `.ca-reactions` `.ca-reactions__chip` `.ca-reactions__chip--mine` `.ca-reactions__count` `.ca-reply` `.ca-reply__body` `.ca-reply__close` `.ca-reply__preview` `.ca-reply__title` `.ca-typing` `.ca-typing--reserve` `.ca-typing__dots` `.ca-typing__text`

`MessageRow` carries `[data-state="pending" | "failed"]`, `[data-highlighted]` and, while its actions are held open on touch, `[data-actions-open]`; `.ca-msg-row--compact` is a continuation row. `MessageComposer` carries `[data-dragging]` while files are dragged over it and `[data-tone="note"]` for a note composer (background `--ca-composer-note-bg`, the warning tint by default); its suggestion list is `.ca-composer__list` with `.ca-composer__opt` options (`[data-highlighted]` on the active one).

## ConversationItem

`.ca-conversation` `.ca-conversation--active` `.ca-conversation--unread` `.ca-conversation__avatar` `.ca-conversation__flags` `.ca-conversation__line` `.ca-conversation__main` `.ca-conversation__meta` `.ca-conversation__preview` `.ca-conversation__preview--typing` `.ca-conversation__previewicon` `.ca-conversation__previewrow` `.ca-conversation__time` `.ca-conversation__title` `.ca-conversation__unread` `.ca-conversation__unread--muted`

## CopyButton

`.ca-copy`

## CopyText

`.ca-copy-text` `.ca-copy-text__value` `.ca-copy-text__icon`, with `data-size`, `data-tone`, `data-mono`, `data-wrap` and `data-copied` on the root.

## CopyField

`.ca-cf` `.ca-cf--multiline` `.ca-cf--sm` `.ca-cf__desc` `.ca-cf__label` `.ca-cf__row` `.ca-cf__value`

Token: `--ca-cf-gap` (falls back to `--ca-field-gap`). The value box is `user-select: all`.

## DataTable

`.ca-col-header__idle` `.ca-col-header-tip` `.ca-col-header` `.ca-col-toggle__check` `.ca-col-toggle__content` `.ca-col-toggle__item` `.ca-col-toggle__trigger` `.ca-datatable__busy` `.ca-datatable__clear` `.ca-datatable__empty-value` `.ca-datatable__end` `.ca-datatable__tfoot` `.ca-datatable__totals` `.ca-datatable__empty-panel` `.ca-datatable__glass` `.ca-datatable__grip-cell` `.ca-datatable__grip-col` `.ca-datatable__grip` `.ca-datatable__group-count` `.ca-datatable__group-row` `.ca-datatable__group-toggle` `.ca-datatable__group` `.ca-datatable__no-results-icon` `.ca-datatable__no-results-inner` `.ca-datatable__no-results-sub` `.ca-datatable__no-results-title` `.ca-datatable__no-results` `.ca-datatable__pin-end` `.ca-datatable__pin-start` `.ca-datatable__resize--active` `.ca-datatable__resize` `.ca-datatable__row--clickable` `.ca-datatable__scroll--busy` `.ca-datatable__scroll` `.ca-datatable__skeleton` `.ca-datatable__table--fixed` `.ca-datatable__table--grip` `.ca-datatable__table--pinned` `.ca-datatable__table--sticky` `.ca-datatable__table` `.ca-datatable__tbody` `.ca-datatable__th--resizable` `.ca-datatable__thead` `.ca-datatable` `.ca-dt-pagination__btn` `.ca-dt-pagination__count` `.ca-dt-pagination__label` `.ca-dt-pagination__nav` `.ca-dt-pagination__select` `.ca-dt-pagination__size` `.ca-dt-pagination` `.ca-dt-toolbar__count` `.ca-dt-toolbar__export` `.ca-dt-toolbar__input` `.ca-dt-toolbar__left` `.ca-dt-toolbar__right` `.ca-dt-toolbar__search-icon` `.ca-dt-toolbar__search` `.ca-dt-toolbar__spinner` `.ca-dt-toolbar` `.ca-facet__badge` `.ca-facet__check` `.ca-facet__clear` `.ca-facet__content` `.ca-facet__count` `.ca-facet__empty` `.ca-facet__footer` `.ca-facet__item--active` `.ca-facet__item-label` `.ca-facet__item` `.ca-facet__list` `.ca-facet__sep` `.ca-facet__trigger` `.ca-spin` `.ca-table-container` `.ca-table-wrap` `.ca-table` `.ca-datatable__card-list` `.ca-datatable__card-skeleton` `.ca-datatable__cards` `.ca-datatable__cards--busy` `.ca-datatable__group-bar` `.ca-datatable__sheet` `.ca-datatable__sort` `.ca-datatable__table--compact` `.ca-dt-toolbar__density`

Below `md` a row is `li.ca-datatable__card` (`.ca-datatable__card-title`, `-subtitle`, `-meta`, `-field`, `-more`, `-actions`; `--pressable` when a long press opens the action sheet) inside `.ca-datatable__cards`. Row actions are `.ca-datatable__actions[data-reveal="hover" | "always"]` with `.ca-datatable__shortcuts` inside; `.ca-datatable__card-actions` stands on the title's line, or last with two shortcuts or more (`--below`). `[data-row]` marks a table row or a card. With `rowHref` the first cell (a card's title) holds `a.ca-datatable__row-link`. `.ca-datatable__table--compact` is the compact density. With selection (`selected` or `bulkActions`), `.ca-datatable__table--select` has a `.ca-datatable__select-cell` per row, a card is `.ca-datatable__card--selectable` with `.ca-datatable__card-select`, `.ca-datatable__select-page` holds the cards' select-all, `[data-selected]` marks a selected row or card, and `.ca-datatable__bulk` (`.ca-datatable__bulk-count`) is the bar.

Look variables of `DataTable`, set on `:root` or on the table's own `class`: `--ca-datatable-card-gap` `--ca-datatable-card-label-size` `--ca-datatable-card-p` `--ca-datatable-card-title-size` `--ca-datatable-card-title-weight` `--ca-datatable-card-value-size` `--ca-datatable-cell-p` `--ca-datatable-compact-cell-py` `--ca-datatable-compact-head-h` `--ca-datatable-control-bg` `--ca-datatable-control-h` `--ca-datatable-control-radius` `--ca-datatable-count-display` `--ca-datatable-empty-bg` `--ca-datatable-empty-min-h` `--ca-datatable-font-size` `--ca-datatable-gap` `--ca-datatable-head-bg` `--ca-datatable-head-case` `--ca-datatable-head-color` `--ca-datatable-head-font-size` `--ca-datatable-head-font-weight` `--ca-datatable-head-h` `--ca-datatable-head-p` `--ca-datatable-head-tracking` `--ca-datatable-no-results-gap` `--ca-datatable-no-results-icon` `--ca-datatable-no-results-icon-bg` `--ca-datatable-no-results-icon-radius` `--ca-datatable-no-results-p` `--ca-datatable-no-results-sub-size` `--ca-datatable-no-results-title-size` `--ca-datatable-page-btn-bg` `--ca-datatable-page-btn-size` `--ca-datatable-page-radius` `--ca-datatable-page-size-bg` `--ca-datatable-page-size-h` `--ca-datatable-page-size-w` `--ca-datatable-search-bg` `--ca-datatable-search-font-size` `--ca-datatable-search-h` `--ca-datatable-search-w` `--ca-datatable-sort-gap` `--ca-datatable-sort-h` `--ca-datatable-sort-idle-opacity` `--ca-datatable-sort-p` `--ca-datatable-sort-radius` `--ca-datatable-tools-display` `--ca-datatable-tools-gap`.

An editable cell (`meta.editable`) is `button.ca-datatable__edit`, which an input in `.ca-datatable__edit-box` (`.ca-datatable__edit-input`, `[aria-invalid="true"]` when refused, `.ca-datatable__edit-error`) replaces while it is edited. With `virtualize`, `tr.ca-datatable__spacer` (height from `--ca-datatable-spacer`) stands for the rows outside the window, and the table has `aria-rowcount`.

## Date

`.ca-cal` `.ca-cal--fill` `.ca-cal--standalone` `.ca-cal__cell` `.ca-cal__day` `.ca-cal__grid` `.ca-cal__head-cell` `.ca-cal__header` `.ca-cal__heading` `.ca-cal__months` `.ca-cal__nav` `.ca-date` `.ca-date--disabled` `.ca-date--error` `.ca-date--sm` `.ca-date-in` `.ca-date-native` `.ca-date-out` `.ca-date__content` `.ca-date__hint` `.ca-date__hint--error` `.ca-date__input` `.ca-date__label` `.ca-date__preset` `.ca-date__presets` `.ca-date__range-sep` `.ca-date__req` `.ca-date__segment` `.ca-date__clear` `.ca-date__trigger` `.ca-date__wrap` `.ca-mp__cell` `.ca-mp__grid` `.ca-mp__month` `.ca-mp__value` `.ca-tf` `.ca-tp__item`
`.ca-cal` `.ca-cal--standalone` `.ca-cal__cell` `.ca-cal__day` `.ca-cal__grid` `.ca-cal__head-cell` `.ca-cal__header` `.ca-cal__heading` `.ca-cal__months` `.ca-cal__nav` `.ca-date` `.ca-date--disabled` `.ca-date--error` `.ca-date--sm` `.ca-date-in` `.ca-date-native` `.ca-date-out` `.ca-date__content` `.ca-date__hint` `.ca-date__hint--error` `.ca-date__input` `.ca-date__label` `.ca-date__preset` `.ca-date__presets` `.ca-date__range-sep` `.ca-date__req` `.ca-date__segment` `.ca-date__clear` `.ca-date__trigger` `.ca-date__wrap` `.ca-mp__cell` `.ca-mp__grid` `.ca-mp__month` `.ca-mp__value` `.ca-tf` `.ca-tp__item`

## Dialog

`.ca-dialog` `.ca-dialog--chromeless` `.ca-dialog--full` `.ca-dialog--split` `.ca-dialog-in` `.ca-dialog-out` `.ca-dialog__actions` `.ca-dialog__body` `.ca-dialog__description` `.ca-dialog__header` `.ca-dialog__title` `.ca-layer-close` `.ca-overlay` `.ca-overlay-in` `.ca-overlay-out`

Dialog panel: `--ca-dialog-width` (overrides the size's max width), `--ca-dialog-radius`, `--ca-dialog-top-offset` (with `placement="top"`, which adds `data-placement="top"` to `dialog.ca-dialog`).

The action footer of Dialog, AlertDialog and Drawer (`.ca-dialog__actions`, `.ca-drawer__actions`) carries `data-ca-actions`: one line at the end, or `data-stacked` (set when the actions do not fit) for a full-width stack with the last action on top. A button with `data-ca-action="destructive"` leads the line on its own and ends the stack, a step further from the rest.

`.ca-overlay` is the modal `<dialog>` itself (`dialog.ca-overlay`), shared by Dialog, AlertDialog, Drawer, Sheet, CommandPalette and DocsSearch. The scrim is `dialog.ca-overlay::backdrop`, driven by `--ca-scrim-color` and `--ca-scrim-blur`. A `background` or `backdrop-filter` on `.ca-overlay` paints the panel, not the scrim.

`.ca-overlay--inline` (with `data-inline` on the `<dialog>`) is the `inline` prop of Dialog, Sheet and Drawer: the panel is `position: absolute` inside the nearest positioned ancestor instead of in the top layer, with no scrim, scroll lock or focus trap, and resolves the tokens of its container (a `data-preset` / `data-theme-scope` island).

Tokens: `--ca-overlay-inline-width` (width of an inline overlay sheet from 900px, default `480px`).

## DisplayOptions

`.ca-display-options` `.ca-display-options__body` `.ca-display-options__chip` `.ca-display-options__chiplist` `.ca-display-options__chips` `.ca-display-options__control` `.ca-display-options__dot` `.ca-display-options__flip` `.ca-display-options__foot` `.ca-display-options__hint` `.ca-display-options__label` `.ca-display-options__layout` `.ca-display-options__link` `.ca-display-options__row` `.ca-display-options__title` `.ca-display-options__trigger`

The popover content is `.ca-display-options` (300px body; the tokens `--ca-popover-padding` and `--ca-popover-max-width` are set on it). `.ca-display-options__trigger` is the round 32px button (44px under a coarse pointer or below 900px) and `.ca-display-options__dot` its "modified" dot. A chip is `.ca-display-options__chip[aria-pressed]`; the sort reverse button is `.ca-display-options__flip[aria-pressed]`.

Tokens: `--ca-display-options-width` (default `300px`).

## Divider

`.ca-divider` `.ca-divider--horizontal` `.ca-divider--vertical`

## DndLayer

`.ca-dnd-indicator` `.ca-dnd-overlay`

## Docs

`.ca-alert__content` `.ca-callout` `.ca-card-grid` `.ca-code` `.ca-codetab` `.ca-codetabs` `.ca-codetabs__bar` `.ca-codetabs__copy` `.ca-codetabs__label` `.ca-codetabs__panels` `.ca-codetabs__tab` `.ca-codetabs__tabs` `.ca-docs` `.ca-docs--bare` `.ca-docs-actions` `.ca-docs-brand` `.ca-docs-header` `.ca-docs-header__inner` `.ca-docs-icon` `.ca-docs-main` `.ca-docs-menu` `.ca-docs-nav` `.ca-docs-nav--folding` `.ca-docs-nav__group` `.ca-docs-nav__label` `.ca-docs-nav__link` `.ca-docs-nav__title` `.ca-docs-pager` `.ca-docs-pager--bar` `.ca-docs-pager__link` `.ca-docs-pager__link--next` `.ca-docs-pager__text` `.ca-docs-pager__title` `.ca-docs-search` `.ca-docs-search-btn` `.ca-docs-search-btn__label` `.ca-docs-search-icon` `.ca-docs-search-in` `.ca-docs-search-out` `.ca-docs-search-pop-in` `.ca-docs-search-pop-out` `.ca-docs-search-results` `.ca-docs-search__bar` `.ca-docs-search__body` `.ca-docs-search__cancel` `.ca-docs-search__context` `.ca-docs-search__empty` `.ca-docs-search__enter` `.ca-docs-search__esc` `.ca-docs-search__icon` `.ca-docs-search__input` `.ca-docs-search__overlay` `.ca-docs-search__result` `.ca-docs-search__result--on` `.ca-docs-search__results` `.ca-docs-search__text` `.ca-docs-search__title` `.ca-docs-section` `.ca-docs-sections` `.ca-docs-sheet-sections` `.ca-docs-sidebar` `.ca-docs-skip` `.ca-docs-spacer` `.ca-docs-theme` `.ca-docs-toc` `.ca-docs-toc-inline` `.ca-kbd` `.ca-link-card` `.ca-link-card__desc` `.ca-link-card__title` `.ca-method` `.ca-method--pill` `.ca-method--plain` `.ca-overlay` `.ca-prose` `.ca-rail-btn` `.ca-step` `.ca-steps` `.ca-toc` `.ca-toc--inline` `.ca-toc--rail` `.ca-toc__current` `.ca-toc__label` `.ca-toc__list` `.ca-toc__sub` `.ca-toc__summary-label` `.ca-release` `.ca-release-jump` `.ca-release-thanks` `.ca-release__meta`

DocsShell content gutter: tokens `--ca-docs-main-pt` `--ca-docs-main-pb` `--ca-docs-main-px` (set on `:root` or an ancestor); prop `padding="none|x|y"` adds `.ca-docs-main--flush`, `.ca-docs-main--flush-x`, `.ca-docs-main--flush-y`; `data-ca-bleed` on a child of the content spans it edge to edge (cancels the horizontal gutter).

DocsHeader: `[data-compact]` on `.ca-docs-header` while its sections do not fit on one line; they move into the menu (`.ca-docs-menu` shows) and no section label wraps.

## Drawer

`.ca-drawer` `.ca-drawer--bottom` `.ca-drawer--left` `.ca-drawer--right` `.ca-drawer-bottom-in` `.ca-drawer-bottom-out` `.ca-drawer-left-in` `.ca-drawer-left-out` `.ca-drawer-right-in` `.ca-drawer-right-out` `.ca-drawer__actions` `.ca-drawer__body` `.ca-drawer__header` `.ca-drawer__header--bare` `.ca-drawer__resize` `.ca-drawer__title` `.ca-layer-close` `.ca-overlay` `.ca-overlay--drawer`

State attributes on `dialog.ca-drawer`: `data-mobile="sheet"`, `data-swipe` (the drag is loaded; the handle is drawn), `data-chromeless` (body padding 0, no header), `data-full-bleed="sm|md|lg"` (full viewport below the breakpoint). `.ca-drawer__body` is a flex column with `min-height: 0`.

## DropdownMenu

`.ca-dropdown-content` `.ca-dropdown-group` `.ca-dropdown-in` `.ca-dropdown-item` `.ca-dropdown-item--destructive` `.ca-dropdown-item--selectable` `.ca-dropdown-item--sub-trigger` `.ca-dropdown-item__chevron` `.ca-dropdown-item__icon` `.ca-dropdown-item__indicator` `.ca-dropdown-item__label` `.ca-dropdown-item__shortcut` `.ca-dropdown-label` `.ca-dropdown-out` `.ca-dropdown-sep` `.ca-dropdown-sub` `.ca-dropdown__point` `.ca-dropdown__trigger`

Scoped variable: `--ca-menu-max` (default `32rem`) caps the panel height together with the room beside the trigger; a longer menu scrolls inside `.ca-dropdown-content` and opens with its checked item in view.

Tokens: `--ca-dropdown-min-width` (default `160px`).

## EmojiPicker

`.ca-emoji` `.ca-emoji-pop` `.ca-emoji__btn` `.ca-emoji__cat` `.ca-emoji__cats` `.ca-emoji__cell` `.ca-emoji__foot` `.ca-emoji__glyph` `.ca-emoji__grid` `.ca-emoji__head` `.ca-emoji__head--pinned` `.ca-emoji__hint` `.ca-emoji__img` `.ca-emoji__input` `.ca-emoji__note` `.ca-emoji__pin` `.ca-emoji__probe` `.ca-emoji__probe--cell` `.ca-emoji__probe--head` `.ca-emoji__row` `.ca-emoji__row--head` `.ca-emoji__search` `.ca-emoji__space` `.ca-emoji__tone` `.ca-emoji__tones`

`.ca-emoji-pop` is the popover that `EmojiButton` opens. Skin tone swatches are `.ca-emoji__tone[aria-checked="true"]`.

## EmptyState

`.ca-empty` `.ca-empty--fill` `.ca-empty--hero` `.ca-empty__actions` `.ca-empty__description` `.ca-empty__guide` `.ca-empty__icon` `.ca-empty__title` `.ca-empty__title--display` `.ca-empty__scene`

`.ca-empty__scene` (#1060) holds the scene or `art`, `data-size="sm|md|lg"`; its width is `--ca-empty-scene-size` (default 64, 120 and 180px, one step down in a slot under 600px). `EmptyScene`: `.ca-empty-scene` with `data-scene` and `data-still`, and the parts `.s` (stroke), `.f` (fill), `.a` (accent), `.w`, `.d` and `.float` (the accent that drifts; none in `sm`, under reduced motion or with `still`).

`.ca-empty--row` (prop `size="row"`, #992): icon, title, description and actions on one line for an empty slot in a list or a grid; the title is a `<p>`, not a heading, and the variant class is not emitted. Token `--ca-empty-row-padding` (default `--ca-space-2 --ca-space-3`; `.ca-empty--bare` wins); the stacked tokens do not apply to a row.

## CollectionGroup

`.ca-collection-group__empty` `.ca-collection-group__name`.

`.ca-collection-group__empty` (#992) is the one line of empty collections: an `EmptyState size="row"` (`.ca-empty--row`) with `role="group"` that spans the parent grid row (`grid-column: 1 / -1`); it reads `--ca-empty-row-padding`. `.ca-collection-group__name` is each name in it: an `<a>` (prop `href`), a `<button>` (prop `onselect`) or a `<span>`.

## ContentLoader

`.ca-content-loader` `.ca-content-loader__brand` `.ca-content-loader__caption` `.ca-content-loader__content` `.ca-content-loader__mark` `.ca-content-loader__pulse`

`data-state="waiting|visible|ready"` on the root; `aria-busy` while loading. Token: `--ca-content-loader-min` (height kept, set from `minHeight`). `LoadingBoundary mode="brand"` renders the same `__brand`, `__mark`, `__caption` and `__pulse` inside its pending region.

## EnvBanner

`.ca-env-banner`, tone on `data-tone` (`info`, `success`, `warning`, `danger`); `data-variant="line"` is a top line (`--ca-env-banner-line`). A fixed pill at the bottom-start corner of the viewport (`z-index: var(--ca-z-snackbar)`), `pointer-events: none`, hidden when printing; drawn only after mount, so it is not in the server HTML. Tokens: `--ca-env-banner-fill`, `--ca-env-banner-on`. `TestAccountBanner` renders the same element.

## CountdownRing

`.ca-countdown` `.ca-countdown__arc` `.ca-countdown__svg` `.ca-countdown__text` `.ca-countdown__track`. State on the root: `data-state="running|expired"`, `data-urgent` once at or under the smallest `announceAt`. Dynamic custom properties: `--ca-cd-size` (diameter) and `--ca-cd-fraction` (0 to 1, the part of the ring left). Colour: `--ca-cd-color`.

## VirtualKeyboard

`.ca-vkb` `.ca-vkb__row` `.ca-vkb__key`. `data-layout="qwerty|numeric"` and `data-size="md|lg|xl"` on the root (keys of 56, 72 and 96 px: `--ca-vkb-key`), `data-kind` on a key (`char`, `accent`, `shift`, `backspace`, `clear`, `space`, `enter`), `aria-pressed` on an armed Shift or accent. Dynamic custom properties: `--ca-vkb-columns` on the root and `--ca-vkb-span` on a key (the grid is 20 columns for qwerty, 3 for numeric). Gap: `--ca-vkb-gap`.

## PinPad

`.ca-pinpad`: a column with the `PinInput` cells above a numeric `VirtualKeyboard`.

## TV scale

`data-ca-scale="tv"` (opt-in `@codeatlasdev/ui/styles/tv.css`, `ca.utilities` layer) on `<html>`: `--ca-font-scale: 1.4` (every text token is at least 18px), a safe margin of `--ca-tv-margin-x` (5vw) and `--ca-tv-margin-y` (5vh) as padding, the same values in `--ca-safe-*` for fixed chrome, and a 4px focus ring with a 4px offset. `spatialNav` (`@codeatlasdev/ui/actions`) moves focus for a remote and reads `[data-ca-spatial]` (with `tabindex="-1"`) as a focus target that is not a Tab stop.

## PolicyGate

`.ca-policy__error` `.ca-policy__heading` `.ca-policy__list` `.ca-policy__paragraph` `.ca-policy__text`. The modal is a `Dialog` (`size="lg"`); `.ca-policy__text` is the scroll region (half the viewport height, a keyboard stop while it overflows).

## CheckoutSteps

`.ca-checkout-steps` `.ca-checkout-steps__body` `.ca-checkout-steps__edit` `.ca-checkout-steps__head` `.ca-checkout-steps__marker` `.ca-checkout-steps__step` `.ca-checkout-steps__summary` `.ca-checkout-steps__title`. State on the step: `data-open`, `data-done`. Token: `--ca-checkout-marker` (marker size).

## QtyStepper

`.ca-qty` `.ca-qty__btn` `.ca-qty__input`. State: `data-size="sm|md"`, `data-disabled` on the root, `data-limit` on a button at the minimum or maximum (it stays focusable). Token: `--ca-qty-height` (control height; 44px on a coarse pointer).

## PriceTiers

`.ca-price-tiers` `.ca-price-tiers__price` `.ca-price-tiers__range` `.ca-price-tiers__row` `.ca-price-tiers__unit`. `data-current` and `aria-current="true"` on the row of the current quantity.

## AgentChat

`.ca-agent-chat__bottom` `.ca-agent-chat__jump` `.ca-agent-chat__turn` `.ca-agent-chat` `.ca-agent-chat__column` `.ca-agent-chat__frame` `.ca-agent-chat__greeting` `.ca-agent-chat__header` `.ca-agent-chat__loading` `.ca-agent-chat__log` `.ca-agent-chat__main` `.ca-agent-chat__narrow` `.ca-agent-chat__note` `.ca-agent-chat__side` `.ca-agent-chat__title` `.ca-agent-chat__turn--fresh` `.ca-agent-chat__welcome`

From `@codeatlasdev/ui/chat`. Variables: `--ca-chat-width` (reading column, 46rem), `--ca-agent-chat-side-width`.

## AgentWindow

`.ca-agent-launcher__failed` `.ca-agent-launcher` `.ca-agent-launcher__badge` `.ca-agent-window`

The corner button (`--ca-agent-launcher-size`) and the class on its window.

## AskAgent

`.ca-ask-agent` `.ca-ask-agent-anchor`

The element being asked about carries `[data-ca-asking]`.

## ChatTrace

`.ca-trace` `.ca-trace__agent` `.ca-trace__agent-name` `.ca-trace__chevron` `.ca-trace__icon` `.ca-trace__reasoning` `.ca-trace__spin` `.ca-trace__steps` `.ca-trace__summary` `.ca-trace__text`

## ChatTurnView

`.ca-turn__open` `.ca-turn__undo` `.ca-turn` `.ca-turn__actions` `.ca-turn__answer` `.ca-turn__bubble` `.ca-turn__edit` `.ca-turn__editor` `.ca-turn__field` `.ca-turn__files` `.ca-turn__image` `.ca-turn__note` `.ca-turn__question` `.ca-turn__remove` `.ca-turn__row` `.ca-turn__time` `.ca-turn__versions` `.ca-turn__wait`

`--ca-chat-user-bg` is the background of the person's bubble.

## FloatingWindow

`.ca-floating__grab` `.ca-floating` `.ca-floating__body` `.ca-floating__header` `.ca-floating__preview` `.ca-floating__title`

`.ca-floating` is the `<dialog>` (inside an `<aside>`), with `data-mode="window" | "expanded" | "minimized" | "sheet"` and, pushing a side, `data-docked="left" | "right"` (the root then has `--ca-dock-left` / `--ca-dock-right`). `.ca-floating__preview` is the dock preview while dragging.

## FreeShippingBar

`.ca-free-shipping` `.ca-free-shipping__text`; `data-reached` once the threshold is met. The bar is a `Progress`.

## CartSummary

`.ca-cart-summary` `.ca-cart-summary__actions` `.ca-cart-summary__note` `.ca-cart-summary__row` `.ca-cart-summary__rows` `.ca-cart-summary__title`. `.ca-cart-summary__row--total` is the total row; `data-tone="discount|muted"` on a row; `data-loading` and `aria-busy` on the root.

## ProductCard

`.ca-product-card` `.ca-product-card__actions` `.ca-product-card__add` `.ca-product-card__badge` `.ca-product-card__body` `.ca-product-card__from` `.ca-product-card__link` `.ca-product-card__media` `.ca-product-card__meta` `.ca-product-card__now` `.ca-product-card__price` `.ca-product-card__title` `.ca-product-card__was`. `data-unavailable` on the root. The link's `::after` covers the card; the add button and `actions` sit above it.

## QrCode

`.ca-qr` `.ca-qr__expired` `.ca-qr__note` `.ca-qr__placeholder` `.ca-qr__refresh` `.ca-qr__svg`. `data-state="loading|ready|expired|error"`. Token: `--ca-qr-size` (side, default 188px). The code is always black on white, whatever the theme: scanners need it.

## OnboardingChecklist

`.ca-onboarding` `.ca-onboarding__count` `.ca-onboarding__desc` `.ca-onboarding__head` `.ca-onboarding__list` `.ca-onboarding__marker` `.ca-onboarding__name` `.ca-onboarding__step` `.ca-onboarding__text` `.ca-onboarding__title`; `data-done` on a finished step.

## Tip

`.ca-tip` `.ca-tip__body` `.ca-tip__content` `.ca-tip__icon` `.ca-tip__title`.

## QuietHoursField

`.ca-quiet-hours` `.ca-quiet-hours__field` `.ca-quiet-hours__fields` `.ca-quiet-hours__hint` `.ca-quiet-hours__next`.

## ChannelLevels

`.ca-channel-levels` `.ca-channel-levels__desc` `.ca-channel-levels__label` `.ca-channel-levels__row` `.ca-channel-levels__text`.

## DeviceList

`.ca-device-list` `.ca-device-list__detail` `.ca-device-list__empty` `.ca-device-list__name` `.ca-device-list__row` `.ca-device-list__text`.

## Presence

`.ca-presence` with `data-state="online|idle|offline"` (offline is a hollow ring; all three take the same box) and `data-overlay` to pin it to the bottom-end corner of the positioned parent. Tokens: `--ca-presence-size` (default `0.625rem`), `--ca-presence-color`. `PresenceList`: `.ca-presence-list` `.ca-presence-list__avatar` `.ca-presence-list__detail` `.ca-presence-list__empty` `.ca-presence-list__meta` `.ca-presence-list__name` `.ca-presence-list__row` `.ca-presence-list__state` `.ca-presence-list__text`.

## AvailabilityBar

`.ca-availability` `.ca-availability__seg` (`data-status="up|degraded|down|gap"`, width from `--ca-availability-share`). Token `--ca-availability-height` (default `--ca-space-3`). Unavailable is striped and no data (`gap`) is outlined and empty, so colour is never the only signal.

## PulseDot

`.ca-pulse-dot` with `data-status="success|warning|error|info|neutral"` and `data-pulse` while the ring runs (only on screen, never under reduced motion). Tokens `--ca-pulse-dot-size` (default `0.625rem`), `--ca-pulse-duration` (default `2s`), `--ca-pulse-color`. `@keyframes ca-pulse-ring`.

## ErrorPage

`.ca-error-page` `.ca-error-page__actions` `.ca-error-page__bubble` `.ca-error-page__hint` `.ca-error-page__id` `.ca-error-page__inner` `.ca-error-page__status` `.ca-error-page__title`

`data-status` (the HTTP status) and `data-inline` on `.ca-error-page`. Token: `--ca-error-page-min` (height kept, set from `minHeight`).

## ExternalLink

`.ca-external-link` `.ca-external-link__icon`

## FileUpload

`.ca-file-upload__alt-hint` `.ca-file-upload__alt-label` `.ca-file-upload__alt` `.ca-file-upload__attachment-body` `.ca-file-upload__attachment` `.ca-file-upload__capture` `.ca-file-upload__cover` `.ca-file-upload__errors` `.ca-file-upload__file-icon` `.ca-file-upload__file-name` `.ca-file-upload__file-size` `.ca-file-upload__file` `.ca-file-upload__hint` `.ca-file-upload__icon` `.ca-file-upload__input` `.ca-file-upload__label` `.ca-file-upload__list` `.ca-file-upload__preview` `.ca-file-upload__progress` `.ca-file-upload__remove` `.ca-file-upload__status--error` `.ca-file-upload__status` `.ca-file-upload__thumb--large` `.ca-file-upload__thumb` `.ca-file-upload__tray` `.ca-file-upload__uploaded` `.ca-file-upload__zone--dragging` `.ca-file-upload__zone` `.ca-file-upload--disabled` `.ca-file-upload`

## FilterBar

`.ca-filter-bar` `.ca-filter-bar__controls` `.ca-filter-bar__count` `.ca-filter-bar__footer` `.ca-filter-bar__sheet` `.ca-filter-chips` `.ca-empty-results` `.ca-empty-results__actions`

## FilterGroup

`.ca-filter-group` `.ca-filter-group__item` `.ca-filter-group__label`

## StepWizard, ChoiceList, StepSearch, StepList (`@codeatlasdev/ui/forms`)

`.ca-step-list__hint` `.ca-step-list__item-extra` `.ca-step-wizard__actions` `.ca-step-wizard__body` `.ca-step-wizard__change` `.ca-step-wizard__chip-label` `.ca-step-wizard__chip-value` `.ca-step-wizard__chip` `.ca-step-wizard__chips` `.ca-step-wizard__error` `.ca-step-wizard__field` `.ca-step-wizard__footer` `.ca-step-wizard__hint` `.ca-step-wizard__hints` `.ca-step-wizard__inner` `.ca-step-wizard__input--area` `.ca-step-wizard__input` `.ca-step-wizard__progress` `.ca-step-wizard__question` `.ca-step-wizard__review` `.ca-step-wizard__row-label` `.ca-step-wizard__row-value` `.ca-step-wizard__row` `.ca-step-wizard__rows` `.ca-step-wizard--fill` `.ca-step-wizard--top` `.ca-step-wizard`

`.ca-choice` `.ca-choice__badge` `.ca-choice__badge--off` `.ca-choice__check` `.ca-choice__empty` `.ca-choice__filter` `.ca-choice__hint` `.ca-choice__label` `.ca-choice__list` `.ca-choice__more` `.ca-choice__num` `.ca-choice__option` `.ca-choice__text`

`.ca-step-search` `.ca-step-search__input` `.ca-step-search__list` `.ca-step-search__option` `.ca-step-search__option--new` `.ca-step-search__status` `.ca-step-search__status--error` `.ca-step-search__sublabel`

`.ca-step-list` `.ca-step-list__btn` `.ca-step-list__btn--add` `.ca-step-list__btn--danger` `.ca-step-list__btn--primary` `.ca-step-list__control` `.ca-step-list__count` `.ca-step-list__error` `.ca-step-list__field` `.ca-step-list__form` `.ca-step-list__item` `.ca-step-list__item-text` `.ca-step-list__items` `.ca-step-list__label`

Options carry `[data-highlighted]`, `[data-selected]` and `[data-unavailable]`; the review has `[data-reviewing]` on the root. `--ca-step-wizard-height` (default `--ca-app-h`) and `--ca-step-wizard-width` (default 40rem) size the screen.

## FormErrorSummary (`@codeatlasdev/ui/forms`)

`.ca-form-errors` `.ca-form-errors__link` `.ca-form-errors__list`

`.ca-form-errors` wraps the error `Alert` (`.ca-alert`, `tabindex="-1"`, the element `focus()` moves to); each problem is a `.ca-form-errors__link` in the `.ca-form-errors__list`.

## Flex


`.ca-flex`

## GlassAppBar

`.ca-app-bar` `.ca-app-bar__content` `.ca-app-bar__leading` `.ca-app-bar__trailing`

## GlassCard


> Deprecated, removed in the next major: use `Card` (`.ca-card*`).
`.ca-glass-card` `.ca-glass-card--flush` `.ca-glass-card--full` `.ca-glass-card__header` `.ca-glass-card__header-actions` `.ca-glass-card__title`

## GlassSurface


> Deprecated, removed in the next major: use `Surface` (`.ca-surface`). Its `glass`, `glass-*` classes are materials utilities.


## Grid

`.ca-grid`

`.ca-heading` `.ca-heading--display` `.ca-heading--display-2` `.ca-heading--display-3` `.ca-heading--h1` `.ca-heading--h2` `.ca-heading--h3` `.ca-heading--h4` `.ca-heading--h5` `.ca-heading--h6` `.ca-highlight` `.ca-highlight--animated`

## Heading

`.ca-heading` `.ca-heading--display` `.ca-heading--display-2` `.ca-heading--display-3` `.ca-heading--h1` `.ca-heading--h2` `.ca-heading--h3` `.ca-heading--h4` `.ca-heading--h5` `.ca-heading--h6`

The modifier is the look (`size`, default the `level`), independent of the `h1`-`h6` element.

## Highlight

`.ca-highlight` `.ca-highlight--animated`

Tokens: `--ca-highlight-pad` (inline overhang of the mark, default `0.12em`).

## HoverCard

`.ca-hovercard-content` `.ca-hovercard-in` `.ca-hovercard-out` `.ca-hovercard__trigger`

## IconTile

`.ca-icon-tile` with `data-tone`, `data-size="sm|md|lg"` and `data-solid`. Token: `--ca-icon-tile-size`.

## Image

`.ca-image` `.ca-image--contain` `.ca-image--cover` `.ca-image--ratio` `.ca-image-picture`

`.ca-image--ratio` is set with the `ratio` prop, plus `.ca-image--cover` or `.ca-image--contain` from `fit`. With `formats` the `<img>` sits in a `<picture class="ca-image-picture">` (`display: contents`). `placeholder` sets `data-placeholder` on the `<img>` while it loads, `data-loaded` once it is decoded, and `--ca-image-placeholder` (the `background` shorthand it paints).

## ImageCrop

`.ca-crop` `.ca-crop__actions` `.ca-crop__error` `.ca-crop__frame` `.ca-crop__hint` `.ca-crop__img` `.ca-crop__loading` `.ca-crop__stage`

`.ca-crop__stage` carries `--ca-crop-ratio` (the picture's width / height) and never passes 55 of the viewport height; `.ca-crop__frame` is the `role="slider"` and takes `left`, `top`, `width` and `height` in percent of the picture.

Tokens: `--ca-crop-shade` (the dark the dimmed picture around the frame mixes with, default black).

## VideoPlayer

`.ca-video` `.ca-video--playing` `.ca-video__bar` `.ca-video__btn` `.ca-video__chapter` `.ca-video__chapter-title` `.ca-video__close` `.ca-video__cue` `.ca-video__error` `.ca-video__fill` `.ca-video__frame` `.ca-video__lang` `.ca-video__media` `.ca-video__overlay` `.ca-video__play` `.ca-video__play-icon` `.ca-video__row` `.ca-video__scrub` `.ca-video__spacer` `.ca-video__track` `.ca-video__volume` (`data-controls` on `.ca-video`, `data-seen` after the first play)

Tokens, set on the player or an ancestor: `--ca-video-max-h` (tallest the picture grows, default 80 of the viewport height), `--ca-video-cue-bg`, `--ca-video-cue-fg` and `--ca-video-cue-size` (the caption box). `--ca-video-aspect` is set from the `aspect` prop. `data-immersive` is on `.ca-video` while a vertical video fills the phone screen; `.ca-video__frame` is then `position: fixed`. `.ca-video__play` is the big button over the picture; the small controls are `.ca-video__btn` and carry `ca-video__rate`, `ca-video__cc`, `ca-video__mute`, `ca-video__pip` and `ca-video__full`.

On-media colours, set on `.ca-video`: `--ca-video-fg` (controls, default white) and `--ca-video-bg` (the picture and every scrim, default black); each scrim, hover and track is a mix of the two.

## VideoCard

`.ca-video-card` `.ca-video-card__img` `.ca-video-card__length` `.ca-video-card__play` `.ca-video-card__thumb` `.ca-video-card__title`

On-media colours, set on `.ca-video-card`: `--ca-video-card-fg` (default white) and `--ca-video-card-bg` (default black) for the play disc and the length badge.

## TrackPreview

`.ca-trackpreview` `.ca-trackpreview__region` `.ca-trackpreview__stage` `.ca-trackpreview__video` `.ca-trackpreview__wait`

`.ca-trackpreview__region` is the `role="slider"` rectangle; its position and size are percentages of the picture.

Tokens: `--ca-trackpreview-shade` (the dark the dimmed track around the region mixes with, default black).

## StoryRail

`.ca-story-rail` `.ca-story-rail__add` `.ca-story-rail__badge` `.ca-story-rail__cell` `.ca-story-rail__item` `.ca-story-rail__name` `.ca-story-rail__ring`

`data-seen` is on `.ca-story-rail__item` once every story of that author was watched; its ring turns from the brand colour to a hairline. The row scrolls sideways and snaps; each item is at least `--ca-touch-target` wide and tall.

## StoryViewer

`.ca-story` `.ca-story__actions` `.ca-story__body` `.ca-story__content` `.ca-story__view` `.ca-story__author` `.ca-story__bars` `.ca-story__btn` `.ca-story__caption` `.ca-story__fill` `.ca-story__frame` `.ca-story__head` `.ca-story__media` `.ca-story__nav` `.ca-story__nav--next` `.ca-story__nav--prev` `.ca-story__seg` `.ca-story__spacer` `.ca-story__stage` `.ca-story__time` `.ca-story__top`

`.ca-story` is the native `<dialog>`; `data-paused` is on it while the bar is stopped (a hold, the pause button, Space, a video that has not loaded) and `data-calm` while `prefers-reduced-motion: reduce` is on, when the bar does not animate. Each `.ca-story__seg` carries `data-state="done" | "active" | "todo"`, and `--ca-story-ms` on `.ca-story__frame` is how long the active segment takes. `.ca-story__frame` is a 9:16 column, the whole screen on a phone.

On-media colours, set on `dialog.ca-story`: `--ca-story-fg` (default white) and `--ca-story-bg` (default black); every scrim, bar and hover is a mix of the two.

## ConsentScreen

`.ca-consent` `.ca-consent__check` `.ca-consent__heading` `.ca-consent__promises` `.ca-consent__success` `.ca-consent__title`

`data-status="idle" | "working" | "success"` is on `.ca-consent`. It is built from `AppLinkHeader`, `RedirectHostCard`, `PermissionList` and `UnverifiedAppAlert`, each also usable alone.

## AppLinkHeader

`.ca-applink` `.ca-applink__dot` `.ca-applink__line`

`data-settled` is on `.ca-applink` once a decision was made: the dot stops in the middle of the line. Under reduced motion it never travels.

## RedirectHostCard

`.ca-redirect` `.ca-redirect__host` `.ca-redirect__list` `.ca-redirect__publisher` `.ca-redirect__row`

## PermissionList

`.ca-perms` `.ca-perms__body` `.ca-perms__desc` `.ca-perms__icon` `.ca-perms__item` `.ca-perms__label` `.ca-perms__risk`

`data-risk="low" | "medium" | "high"` is on `.ca-perms__item`.

## UnverifiedAppAlert

`.ca-unverified`

It is an `Alert` (`severity="warning"`, `role="note"`) carrying that class.

## FeedbackPanel

`.ca-feedback` `.ca-feedback__note` `.ca-feedback__sent` `.ca-feedback__shot`

The panel is a `Dialog` that carries `data-ca-feedback-exclude`: the screenshot leaves out everything inside an element with that attribute (`createFeedbackCapture({ exclude })` changes the selector). Put `data-ca-mask` on any element a screenshot must pixelate.

## AnnotationEditor

`.ca-annot` `.ca-annot__actions` `.ca-annot__cursor` `.ca-annot__hint` `.ca-annot__img` `.ca-annot__surface` `.ca-annot__svg` `.ca-annot__text` `.ca-annot__tools`

`.ca-annot__surface` is the focusable drawing area with `touch-action: none`; the keyboard pointer `.ca-annot__cursor` shows only while it has keyboard focus.

Tokens, set on `.ca-annot`: `--ca-annot-ink` (the cursor ring and the text box border), `--ca-annot-paper` (the halo and the text box fill, white) and `--ca-annot-paper-fg` (the text box text).

## HelpOffer

`.ca-help-offer` `.ca-help-offer__actions` `.ca-help-offer__text`

`data-signal="rage-click" | "invalid-submit"` is on `.ca-help-offer`, which is fixed at the bottom end of the screen above the safe area and carries `data-ca-feedback-exclude`.

## ConsentBanner

`.ca-consent` `.ca-consent__actions` `.ca-consent__hint` `.ca-consent__link` `.ca-consent__option` `.ca-consent__options` `.ca-consent__text` `.ca-consent__title`

## InstallPrompt

`.ca-install` `.ca-install-dismissed` `.ca-install__actions` `.ca-install__body` `.ca-install__close` `.ca-install__error` `.ca-install__glyph` `.ca-install__icon` `.ca-install__steps` `.ca-install__text` `.ca-install__title` `.ca-install-entry` (`InstallEntry`, a `SettingItem`).

`InstallDialog` (#1829): a `Dialog` (its classes) with `.ca-install-dialog__media` above the guide.

`InstallGuide` (#1113): `.ca-install-guide` (`data-device`, `data-browser`, `data-system`) `.ca-install-guide__step` `.ca-install-guide__where` `.ca-install-guide__text`; the drawn screen is `.ca-install-mock` (`data-device`, `data-kind="bar|list|dialog"`) with `.ca-install-mock__bar` `__pill` `__dot` `__hit` `__list` `__row` `__row--hit` `__icon` `__line` `__line--wide` `__dialog` `__buttons` `__btn` `__btn--hit`. `InstalledWelcome`: `.ca-install-welcome` `.ca-install-welcome__icon` `.ca-install-welcome__body` `.ca-install-welcome__title` `.ca-install-welcome__text`.

## Offline (UpdateNotice, ConnectionStatus, SendState) (`@codeatlasdev/ui/offline`)

`.ca-connection-status__line` `.ca-connection-status` `.ca-send-state__text` `.ca-send-state` `.ca-update-notice__actions` `.ca-update-notice__required` `.ca-update-notice__text` `.ca-update-notice`

`UpdateNotice` and `ConnectionStatus` are an `Alert`: the root also carries `.ca-alert` and its severity class. `SendState` carries `.ca-send-state--sending` or `.ca-send-state--failed`.

## EditableRow

`.ca-editable-row` `.ca-editable-row__actions` `.ca-editable-row__fields` `.ca-editable-row__summary` `.ca-editable-row__toggle`

State attribute on the root: `data-open` (fields open while collapsed). The row is a container (`ca-editable-row`): it switches layout at 36rem of its own width. Token: `--ca-field-min` (minimum field width in the wide layout, default 10rem).

## PropertyList

`.ca-property-list` `.ca-property-list__actions` `.ca-property-list__count` `.ca-property-list__header` `.ca-property-list__rows` `.ca-property-list__text` `.ca-property-list__title` `.ca-property-list__toggle` `.ca-property-row` `.ca-property-row__actions` `.ca-property-row__button` `.ca-property-row__inline` `.ca-property-row__label` `.ca-property-row__text` `.ca-property-row__text--empty` `.ca-property-row__value`

State attributes: `data-density` on the list, `data-pending` on a row while `onsave` runs. Token: `--ca-property-row-height` (32px compact, 36px comfortable, 44px under a coarse pointer).

## EditableSection

`.ca-editable-section` `.ca-editable-section__actions` `.ca-editable-section__edit` `.ca-editable-section__empty` `.ca-editable-section__error` `.ca-editable-section__fields` `.ca-editable-section__form` `.ca-editable-section__header` `.ca-editable-section__item` `.ca-editable-section__mode` `.ca-editable-section__read` `.ca-editable-section__title`

State attribute on the root: `data-editing`.

## EditableList

`.ca-editable-list` `.ca-editable-list__empty` `.ca-editable-list__count` `.ca-editable-list__header` `.ca-editable-list__leading` `.ca-editable-list__meta` `.ca-editable-list__name` `.ca-editable-list__panel` `.ca-editable-list__reason` `.ca-editable-list__row` `.ca-editable-list__scroll` `.ca-editable-list__search` `.ca-editable-list__tag` `.ca-editable-list__title` `.ca-editable-list__error`

The list is a container (`ca-editable-list`): the tag hides under 480px of its own width. `data-scroll="list|page"` (the `scroll` prop) on the root. Tokens: `--ca-editable-list-max-height` (the scroll region with `scroll="list"`, default `min(70dvh, 40rem)`), `--ca-editable-list-header-bg` (the sticky header with `scroll="page"`, default `--ca-surface-base`; it sticks under `--ca-sticky-top`). `SortableList` takes `data-variant="rows"` (flat 44px rows).

## FeedList

`.ca-feed-list` `.ca-feed-list__empty` `.ca-feed-list__end` `.ca-feed-list__more` `.ca-feed-list__frame` `.ca-feed-list__item` `.ca-feed-list__pill` `.ca-feed-list__scroller`

Scoped variable: `--ca-feed-list-h` (height of the scrolling area, set by the `height` prop). The scrolling element is `role="feed"`; each `.ca-feed-list__item` is an `<article>`. With `selectable` it is `role="listbox"` and each item a `role="option"` with `aria-selected`; the active row carries `data-highlighted`. `data-frame="none"` (`frame={false}`) on the scroller drops its border.

## NewItemsPill

`.ca-new-items`

## NotificationCenter

`.ca-notif-center` `.ca-notif-center__archive` `.ca-notif-center__body` `.ca-notif-center__dot` `.ca-notif-center__dot--on` `.ca-notif-center__empty` `.ca-notif-center__header` `.ca-notif-center__item` `.ca-notif-center__item--unread` `.ca-notif-center__list` `.ca-notif-center__row` `.ca-notif-center__settings` `.ca-notif-center__text` `.ca-notif-center__time` `.ca-notif-center__title` `.ca-notif-center__trigger`

`.ca-notif-center` is on the popover (or sheet) panel; `--ca-notif-center-width` (default 380px, capped at the viewport) sizes the popover.

Tokens: `--ca-notif-center-max-height` (tallest the panel grows, default `520px`, capped by the room left).

## PushPrompt (`@codeatlasdev/ui/offline`)

`.ca-push-prompt` `.ca-push-prompt__copy` `.ca-push-prompt__row` `.ca-push-prompt__text` `.ca-push-prompt__title`

`.ca-push-prompt` carries `[data-state]` with the state of the flow.

## ShortcutsDialog

`.ca-shortcuts` `.ca-shortcuts__empty` `.ca-shortcuts__group` `.ca-shortcuts__heading` `.ca-shortcuts__list` `.ca-shortcuts__row`

## Kbd

`.ca-kbd`

## Kanban

`.ca-kanban` `.ca-kanban--bare` `.ca-kanban--fade` `.ca-kanban--flat` `.ca-kanban--mobile` `.ca-kanban--move-hover` `.ca-kanban--quiet` `.ca-kanban--rows` `.ca-kanban--tight` `.ca-kanban--snap` `.ca-kanban--swipe` `.ca-kanban__board` `.ca-kanban__body` `.ca-kanban__overview` `.ca-kanban__card` `.ca-kanban__col` `.ca-kanban__cell` `.ca-kanban__cells` `.ca-kanban__chev` `.ca-kanban__colhead` `.ca-kanban__colheads` `.ca-kanban__count` `.ca-kanban__count--toggle` `.ca-kanban__dot` `.ca-kanban__empty` `.ca-kanban__fold` `.ca-kanban__fold-name` `.ca-kanban__fold-drop` `.ca-kanban__grid` `.ca-kanban__grip` `.ca-kanban__group` `.ca-kanban__grouphead` `.ca-kanban__hbtn` `.ca-kanban__head` `.ca-kanban__hidden` `.ca-kanban__hidden-btn` `.ca-kanban__hidden-name` `.ca-kanban__hidden-row` `.ca-kanban__hidden-title` `.ca-kanban__list` `.ca-kanban__minibar` `.ca-kanban__minicount` `.ca-kanban__more` `.ca-kanban__move` `.ca-kanban__nav` `.ca-kanban__nav--next` `.ca-kanban__nav--prev` `.ca-kanban__pick` `.ca-kanban__picker` `.ca-kanban__peek` `.ca-kanban__rail` `.ca-kanban__row` `.ca-kanban__rowbtn` `.ca-kanban__rowhead` `.ca-kanban__rowhead-in` `.ca-kanban__rowname` `.ca-kanban__select` `.ca-kanban__check` `.ca-kanban__selbar` `.ca-kanban__selcount` `.ca-kanban__selclear` `.ca-kanban__skeleton` `.ca-kanban__status` `.ca-kanban__stages-more` `.ca-kanban__strip` `.ca-kanban__summary` `.ca-kanban__summary--row` `.ca-kanban__tab` `.ca-kanban__tab-label` `.ca-kanban__tabs` `.ca-kanban__title`

Tokens: `--ca-kanban-col-width` (column width, default `clamp(15rem, 22vw, 20rem)`), `--ca-kanban-gap` (gap between columns, default `var(--ca-space-3)`), `--ca-kanban-peek` (compact swipe track: how much of the next stage shows at the right edge, default `var(--ca-space-4)`). Desktop board: `.ca-kanban__nav` (`--prev` / `--next`) wraps the previous/next stage `IconButton` over the fade of an edge with hidden columns. Compact layout: `.ca-kanban__strip` wraps the tablist and the `.ca-kanban__stages-more` "+N" button when stages are `hidden`; the "Move to…" and "+N" sheet lists `.ca-kanban__pick` buttons in a `.ca-kanban__picker`. Stable hooks: `data-kanban-column="<column id>"` on each column, `data-card-id="<card id>"` on each card (`li`). With `cardHref` the `.ca-kanban__body` is an `<a>`. Collapsed columns (#1039): a column that is collapsed or empty (`emptyColumns="collapse"`, the default) is `[data-kanban-column][data-collapsed]`, a strip of `--ca-kanban-strip-width` (default `var(--ca-space-8)`, `--ca-touch-target` under a coarse pointer) that opens to `--ca-kanban-strip-open` (default `10rem`) while a card is dragged (`.ca-kanban__board[data-dragging]`); its `.ca-kanban__fold` button is the column's name, count and `aria-expanded`, its list (`aria-hidden`) only takes the drop. `emptyColumns="hide"` renders `.ca-kanban__hidden` (`--ca-kanban-hidden-width`, default `14rem`) with one `.ca-kanban__hidden-row[data-kanban-hidden="<column id>"]` per empty column, each a drop target. Header extras: `.ca-kanban__status`, `.ca-kanban__hbtn` (the "+" and "…" buttons, 24px, 44px under a coarse pointer), `.ca-kanban__count--toggle` (count button with `onsummarychange`) and `data-over-limit` on the count of a column over its `limit`. Selection and peek (#1043): `.ca-kanban--fade` is `edgeFade`; a selected card is `[data-card-id][data-selected]`; `.ca-kanban__select` is the touch checkbox (`aria-pressed`, 44px) with its `.ca-kanban__check`; `.ca-kanban__selbar` is the action bar with `.ca-kanban__selcount` and `.ca-kanban__selclear`; `.ca-kanban__peek` is the fixed, non-modal preview dialog. While a card is dragged its clone is `.ca-kanban__card.ca-dnd-overlay` (fixed, full opacity, a 1px ring). Quiet look (#1042): `.ca-kanban--quiet` (also `--flat`), `.ca-kanban--tight` (`density="compact"`) and `.ca-kanban--move-hover` (`moveVisibility="hover"`, not in the phone layout). Tokens `--ca-kanban-card-bg`, `--ca-kanban-card-bg-hover`, `--ca-kanban-card-ring` (default `--ca-ring-hairline`), `--ca-kanban-head-h`, `--ca-kanban-col-pad`, `--ca-kanban-text-weight`, `--ca-kanban-strip-width`, `--ca-kanban-strip-open`, `--ca-kanban-hidden-width`; `--ca-kanban-chip-h` (24px, 18px compact) is published by the board for `CardChip`, and `--ca-kanban-move-size` and `--ca-kanban-move-gutter` on every card. Also `## CardChip` and `## CardMeta` below. Rows (#1040): with `rows` the desktop board is `.ca-kanban__grid` (`role="table"`, tracks in `--ca-kanban-tracks`, a folded column's track is `--ca-kanban-fold-track`): `.ca-kanban__colheads` (sticky top, one `.ca-kanban__colhead` per column, `data-kanban-column`) and one `.ca-kanban__row[data-kanban-row]` (`role="rowgroup"`, `data-folded` while collapsed) per row with a sticky `.ca-kanban__rowhead` (`.ca-kanban__rowhead-in` sticks to the left, `.ca-kanban__rowbtn[aria-expanded]`, `.ca-kanban__minibar` when folded) and `.ca-kanban__cells` of `.ca-kanban__cell`. Each cell's list is `.ca-kanban__list[data-kanban-list-col][data-kanban-list-row]`. On a phone a row is `.ca-kanban__group` with a `.ca-kanban__grouphead` button. `--ca-kanban-sticky-bg` (default `var(--ca-surface-base)`) paints the sticky heads. `--ca-kanban-max-height` bounds a board with no sized parent (`data-height="content"` lifts it).

## CardChip

`.ca-card-chip` `.ca-card-chip__dot` `.ca-card-chip__icon`

A card pill, `--ca-kanban-chip-h` tall (24px, 18px with `density="compact"`), no fill. Only the dot (`--ca-card-chip-color`, 9px) and the icon (14px) carry colour.

## CardMeta

`.ca-card-meta`

The secondary row of a card at the caption size, wrapping, tabular numbers.

## KpiGrid

`.ca-kpi-grid` `.ca-kpi-grid--dense` `.ca-kpi-grid--strip` `.ca-kpi-grid__grid`

`--strip` is `variant="strip"`: the root is a flush `Card` (one surface) and the cells lose their own fill, shadow and radius and keep a 1px `--ca-outline-default` divider on their top and start edges, clipped on the first row and column. `--dense` is the `dense` prop: an odd count keeps two columns on a narrow container and its last child spans the last row.

## KpiCard

`.ca-kpi` `.ca-kpi__chart` `.ca-kpi__icon` `.ca-kpi__inner` `.ca-kpi__title` `.ca-kpi__trend` `.ca-kpi__trend--down` `.ca-kpi__trend--up` `.ca-kpi__unit` `.ca-kpi__value`

Icon tile (`iconStyle="tile"`): `.ca-kpi__inner` carries `data-icon-style="tile"` and `data-tone="brand|success|warning|error|cat-1…cat-8"`, and `.ca-kpi__icon` becomes the tile. Tokens (set on the card or `.ca-kpi__icon`): `--ca-kpi-tile-size` (default `var(--ca-space-10)`), `--ca-kpi-tile-bg` (default the tone at 14%), `--ca-kpi-tile-fg` (default the tone).

The trend element (`.ca-kpi__trend`, `.ca-stat__trend`) carries `data-tone="good|bad|neutral"`: the verdict behind its colour. `--up`/`--down` only say which way the number moved; with `trendTone="positive-down"` a `--down` trend is `good`. Target `data-tone` to restyle the colour, never `--up`/`--down`.

## Lightbox

`.ca-lightbox` `.ca-lightbox-in` `.ca-lightbox-out` `.ca-lightbox__action` `.ca-lightbox__caption` `.ca-lightbox__caption-text` `.ca-lightbox__close` `.ca-lightbox__counter` `.ca-lightbox__img` `.ca-lightbox__meta` `.ca-lightbox__nav` `.ca-lightbox__nav--next` `.ca-lightbox__nav--prev` `.ca-lightbox__stage` `.ca-lightbox__tools` `.ca-lightbox__video`

On-media colours, set on `dialog.ca-lightbox`: `--ca-lightbox-fg` (default white) and `--ca-lightbox-bg` (default black); the stage, scrims and buttons are mixes of the two.

## LiveList

`.ca-live-list` `.ca-live-list__bar` `.ca-live-list__count` `.ca-live-list__empty` `.ca-live-list__frame` `.ca-live-list__head` `.ca-live-list__item` `.ca-live-list__jump` `.ca-live-list__list` `.ca-live-list__scroller`

## LoadingBoundary

`.ca-loading-boundary` `.ca-loading-boundary__content` `.ca-loading-boundary__pending`

`.ca-locale` `.ca-locale--compact` `.ca-locale--sm` `.ca-locale__chevron` `.ca-locale__code` `.ca-locale__icon` `.ca-locale__name` `.ca-map` `.ca-map-controls` `.ca-map-controls--bottom-left` `.ca-map-controls--bottom-right` `.ca-map-controls--top-left` `.ca-map-controls--top-right` `.ca-map-controls__needle` `.ca-map__canvas` `.ca-map__engine` `.ca-map__overlay`

## LocaleSwitcher

`.ca-locale` `.ca-locale--compact` `.ca-locale--sm` `.ca-locale__code` `.ca-locale__name`

## MapPick

`.ca-map__tooltip` (`@codeatlasdev/ui/map/interact`): follows the pointer; `data-flip-x` / `data-flip-y` flip it away from the stage edge. `MapDraw` previews the shape with `--ca-map-draft-stroke`, `--ca-map-draft-fill` and `--ca-map-draft-handle`, set on the stage.

Tokens: `--ca-map-tip-max-width` (the tip's width, default `240px`).

## MapControls

`.ca-map-controls` `.ca-map-controls--bottom-left` `.ca-map-controls--bottom-right` `.ca-map-controls--top-left` `.ca-map-controls--top-right` `.ca-map-controls__needle` (`@codeatlasdev/ui/map`): the `--<position>` modifier follows the `position` prop.

## MapStage

`.ca-map` `.ca-map__canvas` `.ca-map__engine` `.ca-map__overlay` (`@codeatlasdev/ui/map`): `.ca-map__engine` is the box the engine draws into, inside `.ca-map__canvas`.

## MaskedField

`.ca-masked` (`@codeatlasdev/ui/forms`): the wrapper around the `TextField` (`.ca-tf`).

## MasterDetail

`.ca-md` `.ca-md--expanded` `.ca-md--lg` `.ca-md--md` `.ca-md--resizable` `.ca-md--sm` `.ca-md--stack` `.ca-md__aside` `.ca-md__body` `.ca-md__detail` `.ca-md__grid` `.ca-md__head` `.ca-md__header` `.ca-md__master` `.ca-md__probe` `.ca-md__split` `.ca-md__title`

Tokens: `--ca-md-gap` (with `layout="stack"`, the space between the list, the detail and the aside; default `var(--ca-space-4)`), `--ca-md-list` (master column width, set from `listWidth`, or the persisted px), `--ca-md-aside` (from `asideWidth`), `--ca-md-detail-min` (from `detailMin`); all three are set on `.ca-md__grid`. The grid carries `data-aside="column"` while the aside column exists. The aside is a `<dialog>` with `data-state="inline"` (`three`), `"drawer"` (a modal layer on the right edge, `--ca-sheet-bg` and `--ca-sheet-shadow`) or `"closed"`. The detail is a `<dialog>` with `data-state="inline"` (wide) or `data-state="modal"` (narrow, full-screen layer). `.ca-md--stack` on the root is `layout="stack"`: natural height, the inline detail and aside `position: sticky` under `--ca-sticky-top`, and the narrow detail `data-state="inline"` below the list.

## MediaGrid

`.ca-media-grid` `.ca-media-grid__doc` `.ca-media-grid__doc-title` `.ca-media-grid__duration` `.ca-media-grid__failed` `.ca-media-grid__grid` `.ca-media-grid__grid--single` `.ca-media-grid__grid--wide` `.ca-media-grid__img` `.ca-media-grid__img--hidden` `.ca-media-grid__more` `.ca-media-grid__play` `.ca-media-grid__skeleton` `.ca-media-grid__tile` `.ca-media-grid__cell` `.ca-media-grid__foot` `.ca-media-grid__text` `.ca-media-grid__caption` `.ca-media-grid__meta` `.ca-media-grid__actions`

## MentionField

`.ca-mention` `.ca-mention__caret` `.ca-mention__list` `.ca-mention__opt` (`[data-highlighted]` on the active one) `.ca-mention__opt-hint` `.ca-mention__opt-label`

## Menubar

`.ca-menubar` `.ca-menubar__item`

## MessageBubble

`.ca-bubble` `.ca-bubble--in` `.ca-bubble--out` `.ca-bubble-row` `.ca-bubble-row--in` `.ca-bubble-row--out` `.ca-bubble-row--reacted` `.ca-bubble-row__avatar` `.ca-bubble__actions` `.ca-bubble__body` `.ca-bubble__meta` `.ca-bubble__quote` `.ca-bubble__quote--button` `.ca-bubble__retry` `.ca-bubble__reaction` `.ca-bubble__reaction--mine` `.ca-bubble__reactions` `.ca-bubble__sender` `.ca-bubble__status` `.ca-bubble__status--failed` `.ca-bubble__status--read`

Tokens: `--ca-bubble-shade` (the dark a solid outgoing bubble draws its quote and the quote's hover with, default black).

## MobilePane

`.ca-mobile-pane` `.ca-mobile-pane__body` `.ca-mobile-pane__body--fixed` `.ca-mobile-pane__header`

The pane slides in from the end side and back out on `--ca-enter-slow` / `--ca-enter-base` (`--ca-enter-scale: 0` turns it off). `--ca-mobile-pane-offset` is where it comes from (default `100%`, `-100%` in right-to-left).

## MoneyInput

`.ca-money__sign` (the sign toggle after the input, `aria-pressed="true"` while the amount is negative; rendered with `allowNegative` unless `signToggle={false}`). The field itself is a TextField (`.ca-tf`).

## MotionStage

`.ca-motion-stage` `.ca-motion-stage__bar` `.ca-motion-stage__canvas`

State attributes on `.ca-motion-stage`: `data-playing`, `data-taken`, `data-reduced`, `data-cycle`.

## NavigationMenu

`.ca-navmenu` `.ca-navmenu-in` `.ca-navmenu-out` `.ca-navmenu-panel` `.ca-navmenu__badge` `.ca-navmenu__block` `.ca-navmenu__chevron` `.ca-navmenu__desc` `.ca-navmenu__entry` `.ca-navmenu__icon` `.ca-navmenu__label` `.ca-navmenu__link` `.ca-navmenu__list` `.ca-navmenu__section` `.ca-navmenu__section-title` `.ca-navmenu__text` `.ca-navmenu__title` `.ca-navmenu__trigger` (`.ca-navmenu[data-labels="current"]`; `.ca-navmenu__badge[data-tone="error|warning|neutral"]`)

State hooks: `data-variant="default|pill"` on `.ca-navmenu`; `data-current` on `.ca-navmenu__trigger` and `.ca-navmenu__link` (the current group or page); `data-columns="1|2"` and `data-switch` on `.ca-navmenu-panel` (a panel that took the place of another has no entrance animation).

## NavigationProgress, RouteProgress

`.ca-nav-progress` `.ca-nav-progress__bar`

`data-mode="indeterminate|determinate"` on `.ca-nav-progress`; in determinate mode `data-phase="idle|trickle|done|fade"`. Tokens: `--ca-nav-progress-value` (0 to 1), `--ca-nav-progress-fade` (from `fadeMs`).

## NotificationBell

`.ca-notif-action` `.ca-notif-actions` `.ca-notif-bell` `.ca-notif-empty` `.ca-notif-error` `.ca-notif-header` `.ca-notif-item` `.ca-notif-item--unread` `.ca-notif-item__body` `.ca-notif-item__btn` `.ca-notif-item__dot` `.ca-notif-item__dot--default` `.ca-notif-item__dot--error` `.ca-notif-item__dot--info` `.ca-notif-item__dot--success` `.ca-notif-item__dot--warning` `.ca-notif-item__icon` `.ca-notif-item__read` `.ca-notif-item__text` `.ca-notif-item__time` `.ca-notif-item__title` `.ca-notif-list` `.ca-notif-panel` `.ca-notif-title` `.ca-notif-trigger`

Tokens: `--ca-notif-max-height` (tallest the panel grows, default `480px`, capped by the room left).

## NumberField

`.ca-nf__btn` `.ca-nf__hint--error` `.ca-nf__hint` `.ca-nf__input` `.ca-nf__label` `.ca-nf__req` `.ca-nf__row` `.ca-nf__suffix` `.ca-nf__wrap--error` `.ca-nf__wrap--focused` `.ca-nf__wrap` `.ca-nf--disabled` `.ca-nf--error` `.ca-nf--lg` `.ca-nf--sm` `.ca-nf`

## PageFrame

`.ca-page-frame` `.ca-page-frame__aside` `.ca-page-frame__body` `.ca-page-frame__footer` `.ca-page-frame__grip` `.ca-page-frame__handle` `.ca-page-frame__header` `.ca-page-frame__panel` `.ca-page-frame__toolbar`. State is on `data-mode`, `data-side`, `data-width`, `data-sheet`, `data-detent`, `data-dragging` of the root. Custom properties: `--ca-stage-inset-top|right|bottom|left` on `<html>` (the covered area). Tokens: `--ca-frame-pad-x` (inline padding of header, toolbar, body and footer, default `var(--ca-space-5)`), `--ca-frame-pad-y` (their block padding; each part keeps its own default), `--ca-frame-border-width` (header and footer separators, default `var(--ca-border-width)`).

## PageShell

`.ca-page-shell` `.ca-page-shell--flow` `.ca-page-shell__actions` `.ca-page-shell__bar` (the `barActions`, drawn in the shell's mobile header) `.ca-page-shell__aside` `.ca-page-shell__body` `.ca-page-shell__description` `.ca-page-shell__subtitle` `.ca-page-shell__title-menu` (the `titleMenu` chevron) `.ca-page-shell__count` `.ca-page-shell__extra` `.ca-page-shell__frame` `.ca-page-shell__header` `.ca-page-shell__heading` `.ca-page-shell__icon` `.ca-page-shell__layout` `.ca-page-shell__layout--aside` `.ca-page-shell__layout--reading` `.ca-page-shell__leading` `.ca-page-shell__back` (`backPlacement`) `.ca-page-shell__main` `.ca-page-shell__meta` `.ca-page-shell__more` `.ca-page-shell__status` `.ca-page-shell__title` `.ca-page-shell__title--display` `.ca-page-shell__top` `.ca-shell__content`

`.ca-page-shell__actions` is a right-aligned wrapping flex row (`flex: 0 1 auto`, `min-width: 0`), so many actions wrap instead of being clipped; the title column keeps `min-width: min(12rem, 100%)`. With a `data-priority="primary"` action in it the row gets `data-collapse` (one line, children `flex: none`): `.ca-page-shell__more` wraps the "More" `IconButton` (`ca-icon-btn`) and is shown (`data-shown`) only while an action is hidden; a hidden action carries `data-overflowed` and `display: none` (it stays in the DOM, and its menu entry clicks it). `data-overflow="Label"` names an action's menu entry. The same mechanics as `.ca-toolbar__more`.

`data-aside-bounded` on the aside's grid (`.ca-page-shell__layout`, and the `.ca-aside-split__grid` of AsideSplit, AppForm, AppSettings and PageFrame) when `stickyOffset` is set: the aside sticks at `--ca-aside-top` and is bounded to `--ca-vh` minus that and the shell insets, scrolling inside (#1055). `asideKind` writes `--ca-aside-width` (`preview` `clamp(26rem, 40%, 44rem)`, `properties` `20rem`, `help` `18rem`). `data-aside-wait` on the same grid while `contentReady` is `false`: stacked, the `<aside>` is `display: none`; side by side it shows (#1831). `data-stacked="sheet"` on the `<aside>` with `asideStacked="sheet"`: `display: none` while stacked, its content behind the header button (#2244). `.ca-page-shell__top` wraps the `header` snippet, a full-width row above the grid, so the aside starts under it (#1831).

`.ca-app-settings--embedded` drops the nav's and the content's own padding (#1831): the nav items start on the host page's edge and the content's first row on the first item; only `--ca-space-3` before the nav's border and `--ca-space-6` after it remain (below 900px, `--ca-space-2` under the strip and `--ca-space-4` above the content).

`.ca-page-shell[data-density="compact"]` is the one-line header (`density="compact"`, #1044). `.ca-page-shell__tools` holds the Filters button (`filters`, with `.ca-page-shell__filter-count`; its panel ends with `.ca-page-shell__filters-foot`, the Clear filters and Done row) and the `view` snippet at the end of the header line; `.ca-page-shell__filters` is the row of active filter chips (`activeFilters`, `role="group"`), present only while one is set.

`.ca-page-shell--fit` is a composed screen (`fit`, #1347): a flex column whose body stretches to the visible height. `--ca-screen-h`, declared on `.ca-page-shell` and read by anything inside it, is the usable height of a screen: `--ca-vh-min` (the small viewport: `100svh`, `100vh` where unsupported; stable while the browser bars move) minus `--ca-shell-inset-top` and `--ca-shell-inset-bottom`. It is the floor of a `fit` page in window scroll (`scroll={false}`).

`.ca-page-shell[data-layout="record|dashboard|settings|form|table|fluid"]` is the `layout` recipe (#1080). Tokens, read with a fallback (not declared in the core): `--ca-page-max-record` (90rem), `--ca-page-max-form` (56rem, the content column of `form`), `--ca-page-max-table` (120rem).

`.ca-page-shell__status` is the `status` snippet's row (`role="group"`): one line (`flex-wrap` off, scrolls sideways), `min-block-size: var(--ca-page-status-h, var(--ca-space-6))` so it keeps its height before its chips arrive (#1068), `contain: layout`.

Header: the title and the tile carry `.ca-sr-only--shell` while the shell's mobile header shows the same title (hidden from sight on a phone); a title of its own does not. `.ca-page-shell__icon` is the decorative tile (`icon`), `.ca-page-shell__heading` holds the `<h1>`, `.ca-page-shell__count` (`count`) and `.ca-page-shell__extra` (`titleExtra`). Tokens: `--ca-page-icon-size` (default `var(--ca-space-10)`), `--ca-page-icon-bg` (default `color-mix(in oklab, var(--ca-brand-main) 14%, transparent)`).

## Pagination

`.ca-pagination` `.ca-pagination__ellipsis` `.ca-pagination__nav` `.ca-pagination__page`

## PasswordStrength

`.ca-pwstrength` `.ca-pwstrength__bar` `.ca-pwstrength__label` `.ca-pwstrength__seg` `.ca-pwstrength__text`

`data-score="0|1|2|3"` and `data-layout="stacked|inline"` on `.ca-pwstrength` (`data-empty` while `hideWhenEmpty` hides a score-0 meter: the box collapses, the live label stays in the accessibility tree); `data-on` on a filled `.ca-pwstrength__seg`. Tokens: `--ca-pwstrength-gap` `--ca-pwstrength-empty-bg` `--ca-pwstrength-label-leading` `--ca-pwstrength-label-tracking` (theme key `components.passwordStrength`).

## PieChart

`.ca-pie-center` `.ca-pie-center__label` `.ca-pie-center__value` (`@codeatlasdev/ui/charts`): the centre of a donut: its `centerLabel`, or the slice under the pointer.

## PinInput

`.ca-pin` `.ca-pin--disabled` `.ca-pin--error` `.ca-pin-blink` `.ca-pin__caret` `.ca-pin__cell` `.ca-pin__cells` `.ca-pin__hint` `.ca-pin__hint--error` `.ca-pin__input` `.ca-pin__label` `.ca-pin__root`

## Popover

`.ca-popover-content` `.ca-popover-content--compact` `.ca-popover-in` `.ca-popover-out` `.ca-popover__trigger`

## PullToRefresh

`.ca-ptr` `.ca-ptr__action` `.ca-ptr__indicator` `.ca-ptr__pane`. State is on `data-state` of the root (`idle`, `pulling`, `ready`, `refreshing`; `aria-busy` while refreshing). The root is the scroll container: give it a height. On a touch screen the Refresh button sits in a `.ca-sr-only--focusable` wrapper and shows when it takes focus.

## Gesture actions

`swipeAction` (`@codeatlasdev/ui/actions`) sets `data-ca-swiping` and `--ca-swipe-progress` (0 to 1) on the row while it is dragged, and moves it with `translate`; the equivalent button inside the row carries `data-ca-swipe-fallback`. `edgeSwipeBack` appends `[data-ca-edge-swipe]` (a fixed 20px strip along the start edge, `touch-action: pan-y`) to the element it is on and sets `data-ca-swiping-back` and `--ca-swipe-progress` on it while the strip is dragged.

## PreviewStage

`.ca-pstage` `.ca-pstage__bar` `.ca-pstage__canvas` `.ca-pstage__content` `.ca-pstage__frame` `.ca-pstage__handle` `.ca-pstage__iframe` `.ca-pstage__island` `.ca-pstage__loading` `.ca-pstage__readout` `.ca-pstage__viewport`

`data-dragging` on `.ca-pstage` and `data-active` on the handle while it holds the pointer; `data-scaled` on the viewport when the frame is scaled down to fit. `--pstage-w`, `--pstage-h` and `--pstage-scale` are set inline on the canvas.

## Progress

`.ca-progress` `.ca-progress-shimmer` `.ca-progress__indicator` `.ca-progress__indicator--indeterminate` `.ca-progress__track`

## RadioGroup

`.ca-radio-card__desc` `.ca-radio-card__head` `.ca-radio-card__input` `.ca-radio-card__label` `.ca-radio-group--horizontal` `.ca-radio-group--list` `.ca-radio-group--vertical` `.ca-radio-group` `.ca-radio-indicator` `.ca-radio-input__native` `.ca-radio-input` `.ca-radio-item` `.ca-radio-label__reason` `.ca-radio-label--disabled` `.ca-radio-label`

`variant="cards"`: `.ca-radio-group--cards` holds `.ca-radio-card` items; `data-columns="1|2|3"` (the `columns` prop) caps the cards per row, and `"fill"` marks a minimum width given as `columns`. `data-drawn` marks a card drawn by the `item` snippet. Scoped variable: `--ca-radio-card-min` (default `min(100%, 168px)`), the narrowest a card gets before the grid drops a column.

## RecordHeader

`.ca-record-header` `.ca-record-header__main` `.ca-record-header__heading` `.ca-record-header__title` `.ca-record-header__id` `.ca-record-header__meta` `.ca-record-header__actions`

A `<header>` that wraps: below the width of the title column (`flex: 1 1 16rem` on `__main`) the actions go under the title. `__id` holds the monospace id and its `CopyButton`; `__actions` holds the `primary` snippet and the "More actions" `DropdownMenu`.

## ListItem

`.ca-list-group` `.ca-list-group__label` `.ca-list-group__rows` `.ca-list-item` `.ca-list-item--press` `.ca-list-item__actions` `.ca-list-item__body` `.ca-list-item__bone` `.ca-list-item__chevron` `.ca-list-item__desc` `.ca-list-item__end` `.ca-list-item__hint` `.ca-list-item__leading` `.ca-list-item__meta` `.ca-list-item__target` `.ca-list-item__text` `.ca-list-item__title` `.ca-list-item__value`

`data-variant` (group), `data-tone`, `data-current`, `data-loading` (row). `--ca-list-item-px`, `--ca-list-item-py` and `--ca-list-item-min-height` size a row; declare them on the group or on `:root`.

## SummaryLine

`.ca-summary-line` `.ca-summary-line__bone` `.ca-summary-line__lead` `.ca-summary-line__link` `.ca-summary-line__part`, `data-tone` on a part.

## RecordList

`.ca-record-cell` `.ca-record-list` `.ca-record-list__body` `.ca-record-list__head` `.ca-record-row` `.ca-record-row__actions` `.ca-record-row__cells` `.ca-record-row__identity`

Re-flow: the list is a size container (`container-type: inline-size`), rows stack below 36rem of the list's own width. `--ca-record-columns` (set from the `columns` prop) is the shared `grid-template-columns` of the header and every row; with `actions` the list appends `var(--ca-touch-target)` (the actions track) to it. Write the actions track as the token, never in rem (`2.75rem` is 41px at the 15px root).

## Row


> Deprecated, removed in the next major: use `Flex` (`.ca-flex`).
`.ca-row` `.ca-row--wrap`

## SchemeAsset

`.ca-scheme-asset` `.ca-scheme-asset__dark` `.ca-scheme-asset__light`

## ResizablePanels

`.ca-resizable` `.ca-resizable__handle` `.ca-resizable__panel`

`data-direction="horizontal|vertical"` on `.ca-resizable` and `.ca-resizable__handle`; `data-dragging` on the group and `data-active` on the handle while it holds the pointer. `--ca-panel-size` (percent) is set inline on each panel.

## Screen

`.ca-screen` `.ca-screen-frame--bleed` `.ca-screen-frame--panes` `.ca-screen-frame--wide` `.ca-screen__actions` `.ca-screen__id` `.ca-screen__more`

`Screen` (#1588) renders a `PageShell`, so the page, its header, title and status row are `.ca-page-shell*`; `.ca-screen` is the extra class on that root. `.ca-screen__actions` is the header's action row: one line, every item `flex: none`, an item that does not fit carries `data-overflowed` (`display: none`, it stays in the DOM and its menu entry clicks it). `.ca-screen__more` wraps the "More actions" `IconButton`; it is shown (`data-shown`) while an item is hidden and always (`data-always`) while the screen has a destructive action. `.ca-screen__id` is the entity id beside the title (secondary text, monospace). `.ca-screen-frame` wraps the page and is the container (`container-name: ca-screen`) whose width decides the panes (#1589); `--panes` is the kinds whose panes scroll (the page does not) and `--bleed` the one whose list runs edge to edge (`master-detail`). `.ca-screen__panes` is the column of panes (`data-slots` is how many exist, `data-steps` is present when the first is the wizard's steps) and `.ca-screen__pane` each of them (`data-pane`: `main`, `aside`, `feed` or `steps`; `--ca-pane-order` is its place on a phone). `--ca-screen-main`, `--ca-screen-side` and `--ca-screen-steps` set the widths of the main, supporting and steps panes. `.ca-screen__stack` and `.ca-screen__fill` hold the body of a `panes` kind, and `.ca-screen__auth-actions` the buttons under an `auth` form. In development the outermost element has `data-ca-kind`, `data-ca-decisions`, `data-ca-panes` and `data-ca-scroll`. Below 900 px the primary is in a `.ca-sticky-actions` bar at the end of the body.

## ScrollRow

`.ca-scroll-row` `.ca-scroll-row-group` `.ca-scroll-row__track` `.ca-divider.ca-scroll-row-divider`

State attributes on `.ca-scroll-row`: `[data-fade="start|end|both"]` (the edge(s) that hide more items), `[data-gutter]` (the fade gutter is the `scroll-padding-inline`), `[data-size="sm|md"]`. Tokens: `--ca-scroll-row-h` (height of the row's items, for the touch room), `--ca-scroll-row-fade` (fade width and reveal gutter), `--ca-scroll-row-room` (padding the strip reserves for the focus ring and the touch area; derived).

## Markdown

`.ca-markdown` `.ca-markdown__code` `.ca-html-content` `.ca-table-wrap`

`.ca-markdown[data-size="compact"]` for a chat bubble. Both roots are `.ca-prose`; `th` and `td` carry `[data-align="left|center|right"]`. Tokens: none.

## BlockEditor (`@codeatlasdev/ui/content`)

`.ca-block-editor` `.ca-block-editor__main` `.ca-block-editor__block` `.ca-block-editor__type` `.ca-block-editor__hint` `.ca-block-editor__empty` `.ca-block-editor__note` `.ca-block-editor__actions` `.ca-block-editor__add` `.ca-block-editor__issues` `.ca-block-editor__issues-title` `.ca-block-editor__issue` `.ca-block-editor__preview` `.ca-block-editor--nested`

The field editors inside a block: `.ca-field-editor__row` `.ca-field-editor__item` `.ca-field-editor__fields` `.ca-field-editor__grid` `.ca-field-editor__gridrow` `.ca-field-editor__mono`. `[data-preview]` on the root (the preview sits beside the editor from 60rem of container width); `[data-block-id]` and `[data-block-type]` on each block's editor. Tokens: `--ca-grid-cols` (columns of a table's cell grid, set from the header length).

## BlockRenderer (`@codeatlasdev/ui/content`)

`.ca-blocks` (also `.ca-prose`) `.ca-blocks__checklist` `.ca-blocks__steps` `.ca-blocks__step-title` `.ca-blocks__callout` `.ca-blocks__callout-label` `.ca-blocks__code` `.ca-blocks__figure` `.ca-blocks__missing` `.ca-blocks__sub` `.ca-blocks__faq` `.ca-blocks__link`

`.ca-blocks__callout[data-tone="info|tip|warning|safety"]`, `.ca-blocks__link[data-kind="download-file|product-link"]`. Tokens: `--ca-callout-accent` (the tone's colour, derived from the semantic tokens).

## VersionDiff (`@codeatlasdev/ui/content`)

`.ca-version-diff` `.ca-version-diff__list` `.ca-version-diff__entry` `.ca-version-diff__head` `.ca-version-diff__status` `.ca-version-diff__old` `.ca-version-diff__new` `.ca-version-diff__text` `.ca-version-diff__empty`

`.ca-version-diff__entry[data-status="added|removed|changed|moved|same"]`. Tokens: `--ca-diff-accent` (the status colour; the status is also written in words).

## RichTextEditor (`@codeatlasdev/ui/editor`)

`.ca-rte` `.ca-rte__label` `.ca-rte__box` `.ca-rte__toolbar` `.ca-rte__insert` `.ca-rte__field` `.ca-rte__input` `.ca-rte__placeholder` `.ca-rte__loading` `.ca-rte__variable` `.ca-rte__list` `.ca-rte__opt-label` `.ca-rte__opt-key` `.ca-rte__none` `.ca-rte__hint` `.ca-rte__hint--error` `.ca-rte__missing`

`.ca-rte[data-status="loading|ready|missing"]`, `[data-disabled]` on the root, `[data-invalid]` on `.ca-rte__box`, `[data-active]` on the highlighted option of the list, `[data-variable="key"]` on a variable token (`.ca-rte__variable`, drawn as a pill with its braces). Tokens: `--ca-rte-rows` (height in rows), `--ca-rte-x` and `--ca-rte-y` (where the `{{` list opens, from the caret).

## EmailBuilder (`@codeatlasdev/ui/editor`)

`.ca-email-builder` `.ca-email-builder__edit` `.ca-email-builder__colors` `.ca-email-builder__view` `.ca-email-builder__bar` `.ca-email-builder__title` `.ca-email-builder__scroll` `.ca-email-builder__frame` `.ca-email-builder__hint` `.ca-email-builder__pending`

The preview frame is always 600px wide (the box scrolls when the window is narrower). Tokens: `--ca-email-h` (the frame's height, measured from the email it shows).

Tokens: `--ca-email-width` (width of the preview frame, default `600px`, the width mail clients draw), `--ca-email-paper` (the frame's backdrop, white: an email assumes a white page).

## ScrollArea

`.ca-scroll-area` `.ca-scroll-area__scrollbar` `.ca-scroll-area__scrollbar--h` `.ca-scroll-area__scrollbar--v` `.ca-scroll-area__thumb` `.ca-scroll-area__viewport`

## Section (layout)


`.ca-layout-section`. `lazy` (#1015) sets `data-lazy="sm|md|lg"`: `content-visibility: auto` with `contain-intrinsic-block-size: auto var(--ca-section-intrinsic-size)` (default 600px; `sm` 400px, `lg` 900px).

## SearchField

`.ca-search` `.ca-search__clear` `.ca-search--expandable` `.ca-search__open` (the round button of `expandable`). Scoped variable: `--ca-search-expanded-width` (the open box of `expandable`, default `14rem`). In a compact `PageShell` below 900px an open `expandable` search covers the header row (`.ca-page-shell__tools` becomes absolute over it).

## Autosave (shared by TextField, Select and Switch)

`.ca-autosave` `.ca-autosave--error` `.ca-autosave__retry`. The root of the field carries `data-autosave="idle | saving | saved | error"` while `onsave` is set. `onsave` resolving `"cancel"` restores the saved value and leaves `idle`. `.ca-sel--lg` `.ca-switch-wrapper--described` `.ca-switch__description` `.ca-switch__text` `.ca-tf--lg`

## Select

`.ca-sel` `.ca-sel--disabled` `.ca-sel--error` `.ca-sel--sm` `.ca-sel__check` `.ca-sel__content` `.ca-sel__group` `.ca-sel__group-label` `.ca-sel__hint` `.ca-sel__hint--error` `.ca-sel__icon` `.ca-sel__item` `.ca-sel__item-description` `.ca-sel__item-label` `.ca-sel__item-text` `.ca-sel__label` `.ca-sel__req` `.ca-sel__trigger` `.ca-option-swatch` (`--ca-option-swatch-size`) `.ca-sel__value` `.ca-sel__value--placeholder` `.ca-validity-proxy`

Tokens: `--ca-sel-max-height` (the list scrolls past it, default `280px`).

## SettingItem

`.ca-setting-item` `.ca-setting-item--icon` `.ca-setting-item--press` `.ca-setting-item__chevron` `.ca-setting-item__control` `.ca-setting-item__desc` `.ca-setting-item__icon` `.ca-setting-item__label` `.ca-setting-item__rule` `.ca-setting-item__text`. `--ca-setting-item-text-min` (default 10rem) is the width the text keeps before the control goes under it. A row with `href` is an `<a>`, with `onclick` a `<button>` (`--press`): the whole row is the target, 44px tall at least, filled with `--ca-action-selected` while pressed on a coarse pointer. `--ca-setting-item-px` (inline padding, set by the group) and `--ca-setting-item-icon` (icon box) size the row; the separator `.ca-setting-item__rule` starts after the icon. `SettingGroup`: `.ca-setting-group` (a flush `Card`, `role="group"`).

## SaveBar

`.ca-save-bar` `.ca-save-bar__actions` `.ca-save-bar__body` `.ca-save-bar__error` `.ca-save-bar__kbd` `.ca-save-bar__label` `.ca-save-bar__text`

A `StickyActions` (it carries `.ca-sticky-actions` too) that stays stuck on a desktop layout. `--ca-save-bar-text-min` (`10rem`) is the width the message keeps before the buttons wrap under it.

## Sheet

`.ca-layer-close` `.ca-overlay` `.ca-sheet` `.ca-sheet-fade-in` `.ca-sheet-fade-out` `.ca-sheet-in` `.ca-sheet-out` `.ca-sheet__body` `.ca-sheet__close` `.ca-sheet__description` `.ca-sheet__footer` `.ca-sheet__grab` `.ca-sheet__grab--active` `.ca-sheet__handle` `.ca-sheet__header` `.ca-sheet__meta` `.ca-sheet__overlay` `.ca-sheet__title`

Tokens: `--ca-sheet-max-height` (tallest the bottom sheet grows, default `720px`), `--ca-sheet-width` (width of the centred desktop sheet, default `480px`), `--ca-sheet-handle-width` (the grab handle, default `36px`).

## SiteHeader

`.ca-site-header` `.ca-site-header__bc-sep` `.ca-site-header__breadcrumb` `.ca-site-header__current--display` `.ca-site-header__inner` `.ca-site-header__left` `.ca-site-header__sep` `.ca-site-header__toggle` `.ca-site-header__trailing`

## Skeleton

`.ca-shimmer` `.ca-skeleton` `.ca-skeleton--circular` `.ca-skeleton--rectangular` `.ca-skeleton--rounded` `.ca-skeleton--text` `.ca-skeleton-rows`

The `skeleton` prop of `Avatar`, `KpiCard`, `TextField`, `Table`, `Card` and `GlassCard` sets `[data-skeleton]` (and `aria-busy="true"`) on the component's frame; the placeholder paint and the `ca-shimmer` and `ca-skeleton-pulse` keyframes live in `utilities.css`. Under `data-style` `flat`, `solid` or `outlined` (or with no `data-style` at all, which is `solid`) the sweep is not drawn: the block pulses its opacity (`ca-skeleton-pulse`) instead.

Tokens: `--ca-skeleton-text-gap` (block margin of a text line, default `0.25em`).

## SkipLink

`.ca-skip-link`

## Slider

`.ca-slider` `.ca-slider--sm` `.ca-slider__range` `.ca-slider__thumb` `.ca-slider__track` `.ca-slider-box` `.ca-slider-box__head` `.ca-slider-box__label` `.ca-slider-box__value` `.ca-slider-box__desc`

## SliderField

`.ca-slider-field` `.ca-slider-field__head` `.ca-slider-field__hint` `.ca-slider-field__label` `.ca-slider-field__value`

## SoundToggle

`.ca-rail-btn` `.ca-sound-toggle` `.ca-sound-toggle__btn` `.ca-sound-toggle__volume`

## Spinner

`.ca-spin` `.ca-spinner` `.ca-spinner__arc` `.ca-spinner__track`

## SplashScreen

`.ca-splash` `.ca-splash__logo`

`[data-leaving="flight|fade"]` on `.ca-splash` while it leaves (a flight to `target`, or the 180 ms fade). The background is `--ca-canvas` (`defineTheme({ canvas })`), the surface color without it.

## Marketing blocks (`@codeatlasdev/ui/static`)

`.ca-mk-hero` `.ca-mk-hero__copy` `.ca-mk-hero__highlights` `.ca-mk-hero__img` `.ca-mk-hero__inner` `.ca-mk-hero__kicker` `.ca-mk-hero__media` `.ca-mk-hero__tag` `.ca-mk-hero__text` `.ca-mk-hero__title` `.ca-mk-hero__value` `.ca-mk-actions` `.ca-mk-btn` `.ca-mk-btn--primary` `.ca-mk-btn--secondary` `.ca-mk-cards` `.ca-mk-card` `.ca-mk-card__body` `.ca-mk-card__icon` `.ca-mk-card__img` `.ca-mk-card__link` `.ca-mk-card__meta` `.ca-mk-card__text` `.ca-mk-card__title` `.ca-mk-team` `.ca-mk-member` `.ca-mk-member__city` `.ca-mk-member__link` `.ca-mk-member__links` `.ca-mk-member__name` `.ca-mk-member__photo` `.ca-mk-member__role` `.ca-mk-logos` `.ca-mk-logo` `.ca-mk-logo__img` `.ca-mk-logo__link` `.ca-mk-logo__text` `.ca-mk-gallery` `.ca-mk-figure` `.ca-mk-figure__caption` `.ca-mk-figure__img` `.ca-mk-contacts` `.ca-mk-contact` `.ca-mk-contact__body` `.ca-mk-contact__hours` `.ca-mk-contact__title` `.ca-mk-faq` `.ca-mk-faq__a` `.ca-mk-faq__item` `.ca-mk-faq__q` `.ca-mk-footer` `.ca-mk-footer__brand` `.ca-mk-footer__col` `.ca-mk-footer__grid` `.ca-mk-footer__legal` `.ca-mk-footer__link` `.ca-mk-footer__logo` `.ca-mk-footer__logo-img` `.ca-mk-footer__name` `.ca-mk-footer__socials` `.ca-mk-footer__text` `.ca-mk-footer__title` `.ca-mk-video` `.ca-mk-video__frame` `.ca-mk-video__link` `.ca-mk-video__play` `.ca-mk-video__poster`

Opt-in sheet `@codeatlasdev/ui/styles/static.css` (a layer of `ca.components`); the markup comes from the functions of `@codeatlasdev/ui/static`. `[data-variant="cover|split"]` on `.ca-mk-hero`, `[data-cols="2|3|4"]` on `.ca-mk-cards`, `[data-linked]` on a linked `.ca-mk-card`, `[data-ca-video]` on `.ca-mk-video` (`data-embed`, `data-title`: read by `enhanceVideoFacades`). Tokens: `--ca-mk-max`, `--ca-mk-gap`, `--ca-mk-hero-min-h`, `--ca-mk-nav-h`, `--ca-mk-video-ratio`.

Tokens: `--ca-mk-video-bg` (the video facade's backdrop, set on `.ca-mk-video`).

## Marketing blocks, second set (`@codeatlasdev/ui/static`)

`.ca-mk-crumbs` `.ca-mk-crumbs__link` `.ca-mk-timeline` `.ca-mk-timeline__item` `.ca-mk-timeline__label` `.ca-mk-timeline__title` `.ca-mk-timeline__text` `.ca-mk-facts` `.ca-mk-facts__item` `.ca-mk-facts__label` `.ca-mk-facts__value` `.ca-mk-section` `.ca-mk-section__inner` `.ca-mk-section__head` `.ca-mk-section__title` `.ca-mk-section__intro` `.ca-mk-section__body` `.ca-mk-section__outro` `.ca-mk-carousel` `.ca-mk-carousel__viewport` `.ca-mk-carousel__slide` `.ca-mk-carousel__controls` `.ca-mk-carousel__tabs` `.ca-mk-carousel__tab` `.ca-mk-carousel__toggle` `.ca-mk-carousel__step` `.ca-mk-carousel__count` `.ca-mk-fab` `.ca-mk-fab__label` `.ca-mk-icon` `.ca-mk-prose` `.ca-mk-reveal` `.ca-mk-split` `.ca-mk-split__media` `.ca-mk-card__badge` `.ca-mk-card__footer` `.ca-mk-contact__img` `.ca-mk-member__more` `.ca-mk-pop` `.ca-mk-pop__photo` `.ca-mk-pop__name` `.ca-mk-pop__detail`

`[data-tone="media"]` on `.ca-mk-crumbs` (light text over a photo), `[data-tone="muted|inverse"]` on `.ca-mk-section` (`inverse` also carries `data-theme-scope="dark"`), `[data-cols="2|3|4"]` on `.ca-mk-gallery`, `[data-icon]` on `.ca-mk-fab` (the label hides on a phone), `[data-ca-carousel]` on `.ca-mk-carousel` (`data-interval`, `data-pause`, `data-play`, `data-slide-of`: read by `enhanceCarousel`; the script adds `role="tab"`, `data-state="playing|paused"` on the toggle). `.ca-mk-nav[data-overlay]` is transparent over a hero until the page scrolls past 24px (a scroll-driven animation; solid where unsupported). `.ca-mk-prose` is the marketing counterpart of `.ca-prose`: 68ch measure, larger body, display headings, underlined links.

## Marketing header (`@codeatlasdev/ui/static`)

`.ca-mk-nav` `.ca-mk-nav__actions` `.ca-mk-nav__bar` `.ca-mk-nav__brand` `.ca-mk-nav__desc` `.ca-mk-nav__group` `.ca-mk-nav__langs` `.ca-mk-nav__link` `.ca-mk-nav__list` `.ca-mk-nav__logo` `.ca-mk-nav__menu` `.ca-mk-nav__panel` `.ca-mk-nav__sub` `.ca-mk-nav__sublabel` `.ca-mk-nav__sublink` `.ca-mk-nav__toggle` `.ca-mk-nav__trigger`

`.ca-mk-nav__menu` is a `<details>` (`[data-ca-nav]`, read by `enhanceSiteNav`) and `.ca-mk-nav__group` a nested `<details name>`. Under 900px the closed menu is `display: none` through `::details-content` and the open panel scrolls (`max-height: calc(var(--ca-vh) - var(--ca-mk-nav-h))`); from 900px the nav is always shown and the toggle hidden.

Tokens: `--ca-mk-nav-solid-at` (scroll distance at which an overlay header turns solid, default `24px`), `--ca-mk-media-fg` (header, hero and breadcrumb text over media, set on `.ca-mk-nav`, `.ca-mk-hero` and `.ca-mk-crumbs`).

## Static form (`@codeatlasdev/ui/static`)

Own sheet: `styles/static-form.css` (`styles/static.css` includes it, with `styles/static-reveal.css` for `.ca-mk-reveal`).

`.ca-sform` `.ca-sform__check` `.ca-sform__control` `.ca-sform__error` `.ca-sform__field` `.ca-sform__field--check` `.ca-sform__hint` `.ca-sform__label` `.ca-sform__optional` `.ca-sform__status` `.ca-sform__submit` `.ca-sform__trap`

`[data-ca-form-status]` is the status line (plain text, `tabindex="-1"`: it takes focus on success; `announce()` speaks the same text), with `[data-state="sending|success|error"]` set by `enhanceForm`; `[data-ca-error-for="<name>"]` marks a field's message and `aria-busy` the form while it sends.

## Stack

`.ca-stack`

## SpreadsheetGrid

`.ca-spreadsheet` `.ca-spreadsheet__action` `.ca-spreadsheet__actions` `.ca-spreadsheet__add` `.ca-spreadsheet__cell` `.ca-spreadsheet__cell--readonly` `.ca-spreadsheet__corner` `.ca-spreadsheet__error` `.ca-spreadsheet__grid` `.ca-spreadsheet__head` `.ca-spreadsheet__input` `.ca-spreadsheet__num` `.ca-spreadsheet__rownum`

Cells are `td[data-cell="row:col"]`; `[data-active]` marks the active cell and `[aria-selected="true"]` the selected ones.

## SortableList

`.ca-sortable` `.ca-sortable__content` `.ca-sortable__grip` `.ca-sortable__menu` `.ca-sortable__row`

State attribute on a row: `data-dragging`. Each row carries `data-dnd-item="<id>"`.

## Stat

`.ca-stat` `.ca-stat__hint` `.ca-stat__label` `.ca-stat__trend` `.ca-stat__trend--down` `.ca-stat__trend--up` `.ca-stat__unit` `.ca-stat__value`

`data-empty` on `.ca-stat__value` is `value={null}` ("No data"). While a number counts, the value holds an `aria-hidden` span with the running number and a `.ca-sr-only` one with the final value.

`data-label-placement="above|below"` (default `above`) and `data-label-case="upper|sentence"` and `data-value-font="display|sans"` on `.ca-stat`. Tokens (set on `.ca-stat` or an ancestor): `--ca-stat-label-size`, `--ca-stat-label-weight`, `--ca-stat-value-font`, `--ca-stat-value-weight`, `--ca-stat-value-line-height`, `--ca-stat-gap`.

`data-tone="good|bad|neutral"` on `.ca-stat__trend`: see KpiCard. The arrow and `--up`/`--down` follow the sign; the colour follows `trendTone`.

## StatusChip

`.ca-status-chip` `.ca-status-chip--error` `.ca-status-chip--info` `.ca-status-chip--neutral` `.ca-status-chip--success` `.ca-status-chip--warning` `.ca-status-chip__label`

## Stepper

`.ca-stepper` `.ca-stepper--compact` `.ca-stepper__bar` `.ca-stepper__bar-fill` (`--ca-stepper-progress`, 0 to 1) `.ca-stepper__bubble` `.ca-stepper__count` `.ca-stepper__desc` `.ca-stepper__jump` (the `compact` label that opens the step menu) `.ca-stepper__label` `.ca-stepper__line` (vertical layout only) `.ca-stepper__line--done` `.ca-stepper__step` `.ca-stepper__step--active` `.ca-stepper__step--done` `.ca-stepper__summary` `.ca-stepper__step--error` `.ca-stepper--dots` `.ca-stepper__segments` `.ca-stepper__segment` `.ca-stepper__segment--done` `.ca-stepper__segment--error` (`--ca-stepper-bar-height`; the current bubble reads `--ca-stepper-active-bg`, `-color`, `-border`, `-shadow`) `.ca-stepper__text` `.ca-stepper__list` (`data-orientation`). Scoped variable: `--ca-stepper-text-max` (default `40ch`). The horizontal connector is the step's `::after`. `.ca-stepper--error`

## StickyActions

`.ca-sticky-actions` `.ca-sticky-actions--end` `.ca-sticky-actions--stretch` `.ca-sticky-actions__inner`

Custom property `--ca-sticky-clear` (on the bar, written by the component; read as the sticky `bottom`, default `0px`): the part of its scroller that fixed bars cover, so it rests above a `BottomNav` instead of under or over it; `0px` inside a dialog, a popover or a scroller that already ends above the bar. It registers on the bottom edge as a sticky bar (see Bar insets).

Custom property `--ca-sticky-room` (on the bar, written by the component): the gutter between the bar's parent and its scroller, in px. The bar bleeds over it by `--ca-page-px-sm` at most, so a page with a smaller gutter does not scroll sideways.

## Bar insets

One registry for every bar on the top or bottom edge (#1591, check `fixed-bar-cover`). `BottomNav`, `MobileHeader`, `GlassAppBar`, `SiteHeader`, `StickyActions` and `ConsentBanner` register their size per edge; the registry keeps it with a `ResizeObserver` and writes the sums on `<html>`; a bar leaves it when destroyed. `{@attach fixedBar("bottom")}` registers a bar of your own (`fixedBar(edge, { reserve: false })` for a sticky or dismissible one); `barInsets.top|bottom|floatTop|floatBottom` are the reactive numbers.

- `--ca-inset-top` `--ca-inset-bottom`: what the fixed bars (`reserve`, the default) cover from the screen edge, safe area included: the padding of the page. `AppShellLayout` pads `.ca-main` with it and `--ca-shell-inset-bottom` follows it (below 900px, the `BottomNav`).
- `--ca-float-top` `--ca-float-bottom`: the inset plus the sticky and dismissible bars (`reserve: false`) resting on that edge. `Toaster` (top stacks and bottom stacks) and `CornerAssistant` start beyond it.

Both pairs are removed while no bar is registered on the edge, and every reader gives `var()` a fallback (the old static value), so a page without JS or without bars is laid out as before. `--ca-shell-inset-*`, `--ca-toaster-bottom`, `--ca-toaster-top`, `--ca-sticky-top` and `--ca-sticky-bottom` keep working. `Sheet` never grows taller than the space under `--ca-inset-top`.

## StrikeThrough

`.ca-strike` `.ca-strike--animated`

## Surface


`.ca-surface`

## SurfacePanel


`.ca-surface-panel`

## SwatchGroup

`.ca-swatch` `.ca-swatch-group` `.ca-swatch-group--sm`

Tokens, set on a swatch with a custom colour: `--ca-swatch-check-fg` (the check, default white) and `--ca-swatch-check-halo` (its outline, default black).

## Switch

`.ca-switch` `.ca-switch-wrapper` `.ca-switch__input` `.ca-switch__label` `.ca-switch__label--disabled` `.ca-switch__thumb`

Tokens: `--ca-switch-{track-width,track-height,padding,border-width,border-color,thumb-size,thumb-bg,thumb-shadow,on-bg}`, `--ca-switch-sm-{track-width,track-height,padding,thumb-size}` (prop `size="sm"`, `data-size="sm"`). Theme key `components.switch`.

## Table

`.ca-table` `.ca-table--bare` `.ca-table--cards` `.ca-table--compact` `.ca-table--no-hover` `.ca-table--pinned` `.ca-table--sentence` `.ca-table--sticky-foot` `.ca-table-empty` `.ca-table-empty-body` `.ca-table-group` `.ca-table-group__chevron` `.ca-table-group__count` `.ca-table-group__toggle` `.ca-table-root` `.ca-table-root--cards` `.ca-table-root--static` `.ca-table-row--interactive` `.ca-table-sort` `.ca-table-sort__icon` `.ca-table-wrap` `.ca-table-wrap--cards` `.ca-user-cell` `.ca-user-cell__email` `.ca-user-cell__info` `.ca-user-cell__name`

## DocumentTabs

`.ca-doctabs` `.ca-doctabs__scroll` `.ca-doctabs__list` `.ca-doctabs__menu` `.ca-doctabs__actions` `.ca-doctabs__rename` `.ca-doctab` `.ca-doctab__icon` `.ca-doctab__label` `.ca-doctab__end` `.ca-doctab__close` `.ca-doctab__dot` `.ca-doctab__busy` `.ca-doctab__pin`

On `.ca-doctab`: `data-state="active|inactive"`, `data-status="dirty|busy"`, `data-pinned`, `data-closable`, `data-renaming` (the rename field lies over it). Scoped variables on `.ca-doctabs`: `--ca-doctab-height` (`--ca-control-height-sm`), `--ca-doctab-glyph` (icon size), `--ca-doctab-end` (the status and close box), `--ca-doctab-max-width` (240px, then the label ellipsizes), `--ca-doctab-rename-width` (160px, the rename field's minimum).

## Tabs

`.ca-tabs-content` `.ca-tabs-list` `.ca-tabs-trigger__count` `.ca-tabs-trigger__icon` `.ca-tabs-trigger__label` `.ca-tabs-trigger__marker` `.ca-tabs-trigger` `.ca-tabs`; `data-orientation="horizontal|vertical"`, `data-sizing="equal"` on the list; `--ca-tabs-side-width`

`.ca-tabs-trigger__marker` is the active tab's marker, drawn only while `slideMarkers()` (`@codeatlasdev/ui/motion`) is on (`data-ca-markers` on `<html>`): it then paints the pill fill or the line underline and slides to the next tab, and the trigger itself stops painting them.

`data-fade="start|end|both"` on `.ca-tabs-list` (with `fade`) marks the edges that still hide tabs. Scoped variable: `--ca-tabs-scroll-gutter` (default `--ca-space-8`, the fade width), the room kept beside a revealed or focused tab while an edge is faded.

`--ca-tabs-brand` (`0%` to `100%`, theme `components.tabs.tone`), `--ca-tabs-active-bg`, `--ca-tabs-active-fg`, `--ca-tabs-active-shadow`, `--ca-tabs-list-bg`, `--ca-tabs-list-border-color`. `--ca-seg-brand` does the same for `.ca-seg` (theme `components.segmented.tone`).

## templates

`.ca-form-section` `.ca-form-section--grid` `.ca-form-section--list` `.ca-form-section--stack` `.ca-form-section--nested` `.ca-form-section__desc` `.ca-form-section__fields` `.ca-form-section__header` `.ca-form-section__title`

## Text

`.ca-text` `.ca-text-body` `.ca-text-caption` `.ca-text-heading` `.ca-text-label` `.ca-text-num` `.ca-text-title`; `data-tone`, `data-lines`, `data-truncate` (`Heading` too)

The role classes are also an opt-in stylesheet (`@codeatlasdev/ui/styles/type-roles.css`, `ca.utilities` layer) for any element: `.ca-text-<role>` sets `font: var(--ca-text-<role>)` (`--ca-text-body-font` for `body`) and the role's tracking; `.ca-text-num` adds `font-variant-numeric: tabular-nums`. Override the role with `ThemeOptions.type` or `--ca-text-<role>-{size,leading,tracking,weight}` (`body`, `label` and `caption` sizes are `--ca-font-size-body1`, `-label`, `-caption`, and the label tracking is `--ca-label-tracking`).

## TextArea

`.ca-ta__hint--error` `.ca-ta__hint` `.ca-ta__input` `.ca-ta__label` `.ca-ta__req` `.ca-ta__wrap--error` `.ca-ta__wrap--focused` `.ca-ta__wrap` `.ca-ta--disabled` `.ca-ta--error` `.ca-ta--lg` `.ca-ta`

## Field labels (shared)

`.ca-field-optional`: the "(optional)" text after the label of TextField, TextArea, NumberField, Select, Combobox and Label with `optional` (#1215). A `required` Select or Combobox also carries a visually hidden "(required)" in its label, because its trigger is a button and cannot take `aria-required`.

## Field counter (shared by TextField and TextArea)

`.ca-field-foot` `.ca-field-counter` `.ca-field-counter--warn` `.ca-field-counter--over`: the `counter` of TextField and TextArea (#1120). `.ca-field-foot` is the row under the field that holds the description or error and the count; `.ca-field-counter` is the `n/max` text (`--ca-text-secondary`), `--warn` from `warnAt` of the limit (`--ca-semantic-warning`), `--over` past it (`--ca-semantic-error`).

## TextField

`.ca-tf` `.ca-tf--disabled` `.ca-tf--error` `.ca-tf--sm` `.ca-tf__addon` `.ca-tf__addon--prefix` `.ca-tf__addon--suffix` `.ca-tf__addon--text` `.ca-tf__adorn` `.ca-tf__adorn--lead` `.ca-tf__adorn--trail` `.ca-tf__below` `.ca-tf__hint` `.ca-tf__hint--error` `.ca-tf__input` `.ca-tf__label` `.ca-tf__req` `.ca-tf__reveal` `.ca-tf__wrap` `.ca-tf__wrap--addons` `.ca-tf__wrap--error` `.ca-tf__wrap--focused`

Tokens: `--ca-tf-autofill-flood` (how far the autofill overrides paint the field background, default `1000px`).

## ThemeIsland

`.ca-theme-island`

## AccountMenu

`.ca-account-menu__trigger` (the avatar button) `.ca-account-menu__initials` `.ca-account-menu__identity` `.ca-account-menu__head` `.ca-account-menu__who` `.ca-account-menu__name` `.ca-account-menu__email` `.ca-account-menu__sheet` `.ca-account-menu__list` `.ca-account-menu__row` `.ca-account-menu__theme` `.ca-account-menu__theme-title` (`__head` sits on the identity, `__sheet` on the panel when it is a sheet, `__theme` on the theme picker). A row of the grouped "More" sheet (`.ca-nav-more__row`) carries `[data-tone]` (icon tint) and `[aria-current="page"]`; its badge carries `[data-tone]`.

## ThemeToggle

`.ca-rail-btn` `.ca-theme-toggle` `.ca-theme-toggle__icon` `.ca-theme-toggle__icon--dark` `.ca-theme-toggle__icon--light`

## EventCalendar

`.ca-evcal` `.ca-evcal__toolbar` `.ca-evcal__nav` `.ca-evcal__title-text` `.ca-evcal__month` `.ca-evcal__weekdays` `.ca-evcal__week` `.ca-evcal__cell` `.ca-evcal__day` `.ca-evcal__daynum` `.ca-evcal__events` `.ca-evcal__more` `.ca-evcal__event` `.ca-evcal__time` `.ca-evcal__title` `.ca-evcal__grid` `.ca-evcal__head` `.ca-evcal__dayhead` `.ca-evcal__allday` `.ca-evcal__allday-cell` `.ca-evcal__gutter` `.ca-evcal__body` `.ca-evcal__hour` `.ca-evcal__col` `.ca-evcal__slot` `.ca-evcal__placed` `.ca-evcal__resize` `.ca-evcal__now` `.ca-evcal__agenda` `.ca-evcal__agenda-day` `.ca-evcal__agenda-head` `.ca-evcal__agenda-list` `.ca-evcal__agenda-desc` `.ca-evcal__empty`; tokens `--ca-evcal-hour-h` `--ca-evcal-body-h` `--ca-evcal-gutter` `--ca-evcal-cell-min-h`; `data-view` on `.ca-evcal`; `data-color` (`brand` `success` `warning` `error` `info` `neutral`), `data-all-day`, `data-continues-before`, `data-continues-after`, `data-readonly` on `.ca-evcal__event`; `data-day`, `data-today`, `data-outside` on `.ca-evcal__cell`; `data-today` on `.ca-evcal__dayhead` and `.ca-evcal__col`; `data-hour` on `.ca-evcal__slot`.

## Canvas, CanvasPanel, Background, Controls, Minimap, RemoteCursors, FlowEditor

`.ca-canvas` `.ca-canvas__world` `.ca-canvas__bg` `.ca-canvas__stage` `.ca-canvas__node` `.ca-canvas__port` (`data-tone="success|warning|error"` from `PortDef.tone`, which sets `--ca-canvas-port`) `.ca-canvas__port-label` `.ca-canvas__edges` `.ca-canvas__edge` `.ca-canvas__edge-line` `.ca-canvas__edge-hit` `.ca-canvas__edge-label` `.ca-canvas__guide` `.ca-canvas__marquee` `.ca-canvas__panel` `.ca-canvas__controls` `.ca-canvas__zoom` `.ca-canvas__minimap` `.ca-canvas__minimap-node` `.ca-canvas__minimap-view` `.ca-canvas__cursors` `.ca-canvas__cursor` `.ca-canvas__cursor-name`; tokens `--ca-canvas-bg` `--ca-canvas-grid` `--ca-canvas-node-bg` `--ca-canvas-node-border` `--ca-canvas-node-radius` `--ca-canvas-node-shadow` `--ca-canvas-edge` `--ca-canvas-edge-active` `--ca-canvas-port` `--ca-canvas-selection` `--ca-canvas-guide` `--ca-canvas-error` `--ca-canvas-minimap-w` `--ca-canvas-minimap-h`; `data-selected` `data-highlight` `data-error` `data-type` on `.ca-canvas__node`, `data-variant` on `.ca-canvas__bg`, `data-position` on `.ca-canvas__panel`, `data-readonly` `data-panning` `data-dragging` on `.ca-canvas`. `.ca-flow` `.ca-flow__select` `.ca-flow__main` `.ca-flow__stage` `.ca-flow__rail` `.ca-flow__rail-btn` `.ca-flow__rail-label` `.ca-flow__bar` `.ca-flow__issues` `.ca-flow__card` `.ca-flow__card-icon` `.ca-flow__card-text` `.ca-flow__card-title` `.ca-flow__card-summary` `.ca-flow__badge` `.ca-flow__panel` `.ca-flow__panel-head` `.ca-flow__panel-title` `.ca-flow__panel-body` `.ca-flow__note` `.ca-flow__list-wrap` `.ca-flow__list` `.ca-flow__add` `.ca-flow__rows` `.ca-flow__row` `.ca-flow__row-head` `.ca-flow__row-main` `.ca-flow__row-title` `.ca-flow__row-type` `.ca-flow__row-error` `.ca-flow__outs` `.ca-flow__out` `.ca-flow__out-label` `.ca-flow__link` `.ca-flow__link-go` `.ca-flow__empty`; tokens `--ca-flow-rail-w` `--ca-flow-rail-w-open` `--ca-flow-panel-w`; `data-view` on `.ca-flow`.

Tokens: `--ca-canvas-edge-width` (edge stroke, default `var(--ca-border-width-strong)`), `--ca-canvas-edge-width-active` (a selected or highlighted edge, default 1.5 times that), `--ca-canvas-edge-hit` (the invisible hit stroke around an edge, default `16px`), `--ca-canvas-cursor-fg` (text of a remote cursor's name, default white).

## Whiteboard

`.ca-canvas__shapes` `.ca-board` `.ca-board__item` `.ca-board__edit` `.ca-board__resize` `.ca-board__ink` `.ca-board__bar` `.ca-board__bar--selection` `.ca-board__sep` `.ca-board__swatch`; `data-tool` on `.ca-board`, `data-none` on `.ca-board__swatch`; `--ca-swatch`, `--ca-cursor-x` `--ca-cursor-y` `--ca-cursor-color` (set by the component).

## WorkspaceFrame

`.ca-wsf` `.ca-wsf__bar` `.ca-wsf__zone` `.ca-wsf__zone--start` `.ca-wsf__zone--center` `.ca-wsf__zone--end` `.ca-wsf__chip` `.ca-wsf__rail` `.ca-wsf__surface` `.ca-wsf__overlay` `.ca-wsf__side` `.ca-wsf__side-head` `.ca-wsf__side-title` `.ca-wsf__side-body`; tokens `--ca-wsf-bar-h` `--ca-wsf-rail-w` `--ca-wsf-side-w` `--ca-wsf-min-h` `--ca-wsf-top`; `data-tone` on `.ca-wsf__chip`, `data-corner` on a child of `.ca-wsf__overlay`, `data-side` (`push` `overlay`) on `.ca-wsf`.

## ReleaseTimeline, WhatsNewModal

`.ca-releases` `.ca-releases__groups` `.ca-releases__group` `.ca-releases__date` `.ca-releases__list` `.ca-releases__release` `.ca-releases__head` `.ca-releases__version` `.ca-releases__title` `.ca-releases__body` `.ca-releases__changes` `.ca-releases__change` `.ca-releases__type` `.ca-releases__empty`; `data-type` (`new` `improved` `fixed` `removed`) on `.ca-releases__type`. `WhatsNewModal` is a `Dialog`.

## Timeline

`.ca-timeline` `.ca-timeline__connector` `.ca-timeline__content` `.ca-timeline__chevron` `.ca-timeline__date` `.ca-timeline__desc` `.ca-timeline__detail` `.ca-timeline__dot` `.ca-timeline__dot--default` `.ca-timeline__dot--error` `.ca-timeline__dot--info` `.ca-timeline__dot--success` `.ca-timeline__dot--warning` `.ca-timeline__header` `.ca-timeline__icon` `.ca-timeline__icon--default` `.ca-timeline__icon--error` `.ca-timeline__icon--info` `.ca-timeline__icon--success` `.ca-timeline__icon--warning` `.ca-timeline__item` `.ca-timeline__label` `.ca-timeline__meta` `.ca-timeline__more` `.ca-timeline__toggle` `.ca-timeline__track`

## Toast

`.ca-toast` `.ca-toast--error` `.ca-toast--info` `.ca-toast--success` `.ca-toast--visible` `.ca-toast--warning` `.ca-toast__action` `.ca-toast__body` `.ca-toast__close` `.ca-toast__count` `.ca-toast__description` `.ca-toast__icon` `.ca-toast__message` `.ca-toaster` `.ca-toaster--inline` `.ca-toast__actions` `.ca-toast__avatar` `.ca-toast__open` `.ca-toaster--bottom-center` `.ca-toaster--bottom-left` `.ca-toaster--top` `.ca-toaster--top-center` `.ca-toaster--top-left`; `[data-dragging]` while a finger holds a toast

Tokens: `--ca-toaster-max-width` (default `380px`).

## Toggle

`.ca-toggle`

A `Toggle` is a one-item `ToggleGroup`: it wraps its button in `.ca-toggle-group` (`--outlined` or `--ghost`, `--sm` or `--md`) and the button is `.ca-toggle-group__item.ca-toggle`, so both components share every token and rule below.

## ToggleGroup

`.ca-seg` `.ca-seg--md` `.ca-seg--sm` `.ca-seg__item` `.ca-seg__thumb` `.ca-toggle-group` `.ca-toggle-group--md` `.ca-toggle-group--outlined` `.ca-toggle-group--sm` `.ca-toggle-group__item`

## Tooltip

`.ca-tooltip-content` `.ca-tooltip-in` `.ca-tooltip-out` `.ca-tooltip__trigger`

Tokens: `--ca-tooltip-max-width` (default `240px`).

## InfoTip

`.ca-info-tip__rich` `.ca-info-tip-content` `.ca-info-tip`

`data-state="open|closed"` on `.ca-info-tip`. Under a coarse pointer the button gets an invisible `--ca-touch-target` square (`::after`).

Tokens: `--ca-info-tip-max-width` (default `240px`).

## TrendBadge

`.ca-trend-badge` is a `Badge` pill (`.ca-badge--inline`, tone `success`, `danger` or `neutral`, `--subtle`) with tabular numerals.

## TrendLine

`.ca-trend-line` `.ca-trend-line__svg` `.ca-trend-line__line` `.ca-trend-line__area` `.ca-trend-line__bar` `.ca-trend-line__dot` `.ca-trend-line__state` `.ca-trend-line__ghost` `.ca-trend-line__empty-label`

One SVG stretched to the box (`--ca-trend-line-h`, the `height` prop). The colour is `--ca-trend-line-color` (set from `trend` or `color`, default `--ca-text-secondary`); the line keeps a 2px stroke at any size. `__dot` is a value with no neighbour, positioned over the SVG; `__state` holds the skeleton or the dashed "no data yet" placeholder.

## ActivityStrip

`.ca-activity-strip` `.ca-activity-strip__caption` `.ca-activity-strip__plot` `.ca-activity-strip__col` `.ca-activity-strip__bar` `.ca-activity-strip__bar--a` `.ca-activity-strip__bar--b` `.ca-activity-strip__ticks` `.ca-activity-strip__tick` `.ca-activity-strip__mark` `.ca-activity-strip__empty` `.ca-activity-strip__ghost` `.ca-activity-strip__empty-label` `.ca-activity-strip__loading` `@keyframes ca-strip-grow`

Columns mirrored on an axis, on plain CSS. Colours come from `--ca-strip-a`, `--ca-strip-b` (default `--ca-brand-text`) and `--ca-strip-b-opacity` (default `0.5`); `data-active` marks the column in focus. `--ca-strip-axis` on `.ca-activity-strip__plot` is where the axis sits, in percent from the top (50, or the peaks' share with `axis="proportional"`). The entry animation lasts `400ms * --ca-motion-scale`, so it is off under reduced motion.

## DiffBars

`.ca-diff-bars`

An `ActivityStrip` with `--ca-strip-a: var(--ca-semantic-success)`, `--ca-strip-b: var(--ca-semantic-error)` and a solid `--ca-strip-b-opacity: 1`.

## RangeHistogram

`.ca-range-histogram` `.ca-range-histogram__bars` `.ca-range-histogram__bar` `.ca-range-histogram__bar--played` `.ca-range-histogram__playhead` `.ca-range-histogram__slider`

Bars with a range `Slider` over them. `data-selected` marks a bar inside the range; `--ca-rh-height` (the `height` prop) sets the bars' height. The colour transition lasts `--ca-duration-fast * --ca-motion-scale`.

## BetaBadge

A `Badge` pill (`.ca-badge--inline.ca-badge--info.ca-badge--subtle` by default); no classes of its own.

## RankedBar (`@codeatlasdev/ui/charts`)

`.ca-ranked-bar` `.ca-ranked-bar__row` `.ca-ranked-bar__label` `.ca-ranked-bar__bar` `.ca-ranked-bar__value`

A list of `label · bar · number` rows on one grid, the bar a `Progress`. The row sets `--ca-progress-bar` from the chart palette (brand by default), the fill is never thinner than 3% of the track, `data-empty` marks a zero row.

## SegmentedBar (`@codeatlasdev/ui/charts`)

`.ca-segmented-bar` `.ca-segmented-bar__bar` `.ca-segmented-bar__seg` `.ca-segmented-bar__list` `.ca-segmented-bar__item` `.ca-segmented-bar__swatch` `.ca-segmented-bar__name` `.ca-segmented-bar__value` `.ca-segmented-bar__pct`

Segments take their colour from `--ca-seg-color` (the chart palette per label, or the item's `color`) and their width from `--ca-seg-grow`.

## Turnstile

`.ca-turnstile`

## VirtualList

`.ca-virtual-list` `.ca-virtual-list__empty` `.ca-virtual-list__head` `.ca-virtual-list__item` `.ca-virtual-list__list` `.ca-virtual-list__loading` `.ca-virtual-list__older` `.ca-virtual-list__failed` `.ca-virtual-list__pin` `.ca-virtual-list__scroller` `.ca-virtual-list__sticky` `.ca-virtual-list--bordered`

`variant="plain"`: `.ca-virtual-list__list` and `.ca-virtual-list__item` are `<div>`s instead of `<ul>`/`<li>`; the `header` snippet renders inside `.ca-virtual-list__head` (above the "load older" button when both show), the `footer` snippet after the list, inside the scroller.

`.ca-virtual-list__loading` is a state of `.ca-virtual-list__older` (the same `<button>`, with `aria-busy="true"` and `aria-disabled="true"`) while `loadingMore`; it was a separate `<p>` until #1067.

A row that `scrollToKey(key, { highlight: true })` landed on carries `[data-ca-flash]` for 1.6 s (and stays tinted, not animated, under `prefers-reduced-motion`). `.ca-virtual-list__sticky` is the `aria-hidden` copy of the group separator pinned at the top by `stickySeparators`; `.ca-virtual-list__pin` is its zero-height anchor.

---

## Data attributes

These attributes are part of the public contract too (an app can restyle one axis with an attribute selector). They are set by `Surface`/`Card`/`SurfacePanel` and the layout primitives; their rules live in `@layer ca.materials` (Surface) and `@layer ca.utilities` (layout).

| Attribute | Values | On |
|---|---|---|
| `data-elevation` | `0` `1` `2` `3` `4` `5` | `.ca-surface` |
| `data-material` | `auto` `solid` `frosted` `glass` `liquid` | `.ca-surface` |
| `data-tone` | `neutral` `brand` `success` `warning` `error` `info` | `.ca-surface` |
| `data-variant` | `filled` `outlined` `ghost` | `.ca-surface` |
| `data-fill` | (present) | `.ca-tabs-list` (the `fill` prop of `Tabs`: the list spans its container) |
| `data-variant` | `pill` `line` | `.ca-tabs`, `.ca-tabs-list`, `.ca-tabs-trigger` (the `variant` prop of `Tabs`) |
| `data-radius` | `none` `sm` `md` `lg` `xl` `pill` | `.ca-surface` |
| `data-interactive`, `data-glow` | present or absent | `.ca-surface` |
| `data-grain` | present, or `animated` | `.ca-surface` |
| `data-ca-blur` | `ultra-thin` `thin` `regular` `thick` `chrome` `mat-thin` `mat-regular` `overlay` `chrome-layer` `tooltip` `sheet` | any blurred element that is not a `.ca-surface` (Tabs list, Chip, Toast, Rail, Panel, FloatingLayer...) |
| `data-ca-blur-wide-off` | present or absent | an element with `data-ca-blur`: no blur from 900px up (StickyActions, the docs pager) |
| `data-ca-blur-layer` | `ultra-thin` `thin` `regular` `thick` `chrome` `mat-thin` `mat-regular` `chrome-layer` | a header, top bar or nav that can contain `position: fixed` menus (`SiteHeader`, `GlassAppBar`): the same roles as `data-ca-blur`, painted by a `::before` layer (`inset: 0`, `z-index: -1`, `pointer-events: none`) so the element is not the containing block of its fixed descendants (#842) |
| `data-ca-perf` | `high` `low` | `<html>`: `low` removes every `backdrop-filter`, makes fills opaque and flattens large shadows, and leaves only `opacity` and `transform` moving: `--ca-paint-scale` is 0, so `--ca-paint-fast` (the duration of a color, background or shadow transition) is 0 (#665). Written by the init script when the theme sets `performance`, and by `perf.set` |
| `data-ca-perf-auto` | present or absent | `<html>`, in `auto`: the blur and the paint transitions also go while an element with `data-ca-live-media` is in the page |
| `data-ca-live-media` | present or absent | a video tile or animated canvas the app marks while it plays |
| `data-ca-perf-safe` | present or absent | an element whose subtree never blurs, in any mode |
| `data-ca-reason` | present or absent | a `.ca-btn` that is disabled with a `disabledReason`: it keeps taking pointer events (so a tap can speak the reason) and `cursor: not-allowed` shows (#835) |
| `data-ca-hidden` | present or absent | `<html>` while the page is in the background, from `pageVisibility.init()` (Toaster and Carousel start it) (#662) |
| `data-ca-restoring` | present or absent | `<html>`, from `scrollRestoreHead()`: hidden until a reload or back/forward restores its scroll position, on engines without `rel=expect` (#973) |
| `data-ca-loading` | present or absent | `<html>`, from `firstPaintGuardHead()`: transitions and entrance animations off until two frames have run (#973) |
| `data-ca-seeded` | present or absent | `<html>`, from `seededHead()` (`/kit`) or `restoreUser()` (`/state`): this device remembers a signed-in person from the last 24 hours, so the app opens on their cached data and `SplashScreen` leaves at once (#1114) |
| `data-gap`, `data-p`, `data-px`, `data-py` | spacing steps `0` `0.5` ... `24` (`--ca-space-<step>`) | layout primitives |
| `data-align`, `data-justify`, `data-direction`, `data-wrap`, `data-columns` | see Layout primitives docs | layout primitives |
| `data-<bp>-<prop>` | the same, from `sm` (600) `md` (900) `lg` (1200) `xl` (1536) px up | layout primitives |
| `data-size` | `sm` `md` `lg` `xl` (Container), `1` `2` `3` (Section) | `.ca-container`, `.ca-layout-section` |

`data-ca-blur` is the only way a component blurs its backdrop: the filter is declared once per role in `surface.css` (`@layer ca.materials`) from the `--ca-blur-*`, `--ca-mat-*-filter`, `--ca-overlay-blur`, `--ca-chrome-blur`, `--ca-tooltip-blur` and `--ca-sheet-blur` tokens, so `html[data-style]` turns every one of them off or down together. A page with no `data-style` attribute is `solid` (`:root:not([data-style])` shares the solid block), so no blur until `data-style` is `glass` or `frosted`. Override a single role with `[data-ca-blur="thick"] { --ca-blur-role: ... }` (unlayered app CSS wins). The modal scrim is `dialog.ca-overlay::backdrop` and reads `--ca-scrim-blur`. An element that holds `position: fixed` descendants (a header with a phone menu panel) must use `data-ca-blur-layer` instead of `data-ca-blur`: a `backdrop-filter`, `filter` or `transform` on it turns it into their containing block and the panel collapses to its box. The element must be positioned and have a `z-index` (the layer sits at `z-index: -1` in its stacking context).

Surface and layout CSS variables (`--ca-surface-*`, `--ca-elevation-*`, `--ca-blur-role`) are tokens, not listed here.

---

## Text utilities

`.ca-truncate` (one line, ellipsis, `min-width: 0`) and `.ca-clamp` (`--ca-clamp` lines, default 2), in `ca.utilities`, opt-in via `@codeatlasdev/ui/styles/text.css` (#724). `.ca-measure` caps running text at `max-inline-size: var(--ca-measure, 52ch)` (#1080).

---

## Component tokens

A component token is a custom property a component reads before its default: `--ca-<component>-<property>` for the component, `--ca-<component>-<size|part>-<property>` for one size or part (it wins over the first). Declare it on `:root`, on a wrapper or through `ThemeOptions.components`. Unset, the component draws what it always drew. Renaming or removing a token below is a breaking change, like a class.

- **Button** `--ca-btn-font-weight` `--ca-btn-letter-spacing` `--ca-btn-line-height` `--ca-btn-gap` `--ca-btn-{sm,md,lg}-height` `--ca-btn-{sm,md,lg}-padding-x` `--ca-btn-{sm,md,lg}-font-size` `--ca-btn-{sm,md,lg}-font-weight` `--ca-btn-{sm,md,lg}-letter-spacing` `--ca-btn-{sm,md,lg}-gap` `--ca-btn-ghost-border-width` `--ca-btn-disabled-bg` `--ca-btn-disabled-color` `--ca-btn-disabled-border-color` `--ca-btn-disabled-border-width` `--ca-btn-disabled-opacity` `--ca-btn-touch-height`
- **IconButton** `--ca-icon-btn-size-{sm,md,lg}` `--ca-icon-btn-font-weight` `--ca-icon-btn-letter-spacing` `--ca-icon-btn-touch-size` `--ca-icon-btn-disabled-color` `--ca-icon-btn-disabled-border-color` `--ca-icon-btn-disabled-border-width` `--ca-icon-btn-disabled-opacity`
- **Tabs** `--ca-tabs-trigger-height` (default `--ca-control-height-sm`) `--ca-tabs-trigger-padding-x` (default `--ca-space-3-5`) `--ca-tabs-trigger-radius` (default `--ca-radius-pill`; `--ca-radius-sm` for `variant="line"`) `--ca-tabs-trigger-font-size` (default `--ca-font-size-body2`) `--ca-tabs-trigger-line-height` (default inherited); `data-fill` on `.ca-tabs-list` is the `fill` prop of `Tabs`
- **Dialog, AlertDialog, Drawer, Sheet** (the `sheet` role, next to `overlay`, `panel` and `chrome`; `:root` in `materials.css`; DocsSearch reads `--ca-sheet-bg` too) `--ca-sheet-bg` (default `--ca-surface-floating`, else `--ca-surface-overlay`) `--ca-sheet-blur` (default `none`; read through `data-ca-blur="sheet"`) `--ca-sheet-border` (default `--ca-outline-subtle`; the colour of the panel's CSS border, a drawer keeps no border on its page edge, a bottom sheet none on its bottom) `--ca-sheet-shadow` (default `--ca-shadow-xl`). Set the four on `:root` and every modal panel turns glass, with no selector. `prefers-reduced-transparency: reduce` drops the blur and paints `--ca-glass-tint-solid`; forced colors drop the blur and the shadow. The scrim keeps `--ca-scrim-color` / `--ca-scrim-blur`. Every panel that opens a `<dialog>` or a `FloatingLayer` paints from these roles. The exceptions: the inverse labels (Tooltip, RailTooltip, InfoTip), the Lightbox scrim and the full-screen panes, which paint the page (MobilePane, MasterDetail, the built-in More dialog of BottomNav).
- **Toaster** `--ca-toaster-bottom` (default `--ca-space-6`; above the `BottomNav` on a phone) `--ca-toaster-top` (stacks at the top, default the safe-area inset plus `--ca-space-6`)
- **Slider** (`crossing="stop"` holds a range thumb against the other) `--ca-slider-height` `--ca-slider-track-height` `--ca-slider-thumb-size`; `.ca-slider--sm` (`size="sm"`)
- **SimpleTable** `--ca-table-cell-px` `--ca-table-cell-py` `--ca-table-row-h` `--ca-table-head-h` `--ca-table-head-py` `--ca-table-bg` (the paper under the rows; `AppList` sets it) `--ca-table-head-bg` `--ca-table-head-font-size` `--ca-table-head-weight` `--ca-table-cell-color` (every density); `.ca-table--no-hover` (`hover={false}`); `data-accent` + `--ca-table-group-accent` on a group row (`TableGroupRow accent`); `--ca-table-head-block` (the sticky header's height, measured by the table: a group head sticks under it; in cards mode it sticks under `--ca-sticky-top`); `.ca-table-sort-th--end` (`TableSortHeader align="end"`)
- **Kbd** `--ca-kbd-size` `--ca-kbd-font-size` `--ca-kbd-line-height`
- **Avatar** `--ca-avatar-fallback-{bg,color,size,weight}` `--ca-avatar-{xs,sm,md,lg,xl}-fallback-{size,weight}`; prop `tone="neutral"` (`data-tone="neutral"` on `.ca-avatar`, `data-size` on named sizes)
- **AvatarGroup** `--ca-avatar-group-overlap` `--ca-avatar-group-ring`
- **Fields** (TextField, TextArea, Select, Combobox, NumberField, the date fields), one chain: `--ca-<prefix>-<token>` wins over `--ca-field-<token>` wins over the default. Prefixes `tf`, `ta`, `sel`, `cb`, `nf`, `date`. Tokens: `gap` (default `--ca-space-1-5`), `label-line-height` (shared name `--ca-field-label-leading`), `label-tracking` (default inherited), `hint-leading`, `hint-tracking`, `letter-spacing` and `line-height` of the typed text (shared names `--ca-input-letter-spacing` default `normal`, `--ca-input-line-height` default `1`; Select, Combobox, NumberField and the date fields keep inheriting both until set). Shared only: `--ca-field-hint-color`, `--ca-field-required-color`. Theme keys: `components.field|textField|textArea|select|combobox|numberField` take `gap`, `labelLeading`, `labelTracking`, `hintLeading`, `hintTracking`, `letterSpacing`, `lineHeight`
- **Field box** `[data-ca-field-ring]`, one rule for every field: its value is the state (empty, `error`, `readonly`, `disabled`). Tokens `--ca-field-bg` `--ca-field-border-color` `--ca-field-border-hover` `--ca-field-shadow` `--ca-field-edge` (the firm lower edge, 3:1) `--ca-field-radius`
- **Field variant** `data-ca-field="outlined|filled|underline"` on a field root or on `<html>` (prop `variant`, theme key `components.field.variant`) re-declares `--ca-field-bg`, `--ca-field-border-color`, `--ca-field-shadow` and `--ca-radius-control`; `--ca-field-border-width` (theme `components.field.borderWidth`) is read by every field border; theme `components.field.height|radius` emit `--ca-control-height` and `--ca-radius-control`
- **TextField** `--ca-tf-addon-bg` `--ca-tf-reveal-size` `--ca-tf-reveal-radius` `--ca-tf-reveal-icon-size` `--ca-tf-error-ring` (`none` keeps the border colour only); `--ca-ta-min-height` on TextArea (the visible box, border included); `--ca-radius-control-multiline` (TextArea corner, default the control radius capped at `--ca-radius-lg`, so `controlRadius: pill` never makes it a stadium)
- **Checkbox and radio marks** (`Checkbox`, `RadioGroup`, `CheckboxGroup`, cards too) `--ca-choice-size` (20px, 22px on a touch screen) `--ca-choice-radius` (follows the size) `--ca-choice-bg` (`--ca-field-bg`) `--ca-choice-border-color` (`--ca-edge-boundary`, keep 3:1)
- **Chip** `--ca-chip-delete-opacity` (0.7): the remove button at rest
- **Switch** `--ca-switch-track-width` (44px) `--ca-switch-track-height` (24px) `--ca-switch-padding` `--ca-switch-border-width` (`--ca-border-width`) `--ca-switch-border-color` (off `--ca-edge-boundary`, on none) `--ca-switch-thumb-size` `--ca-switch-thumb-bg` `--ca-switch-thumb-shadow` `--ca-switch-on-bg`; `--ca-switch-sm-{track-width,track-height,padding,thumb-size}` for `size="sm"` (`data-size="sm"` on `.ca-switch`, default 32 x 20, 14px thumb); the thumb travels `track - thumb - 2 * (padding + border)`; theme key `components.switch`. Typography: `typography.displaySizes` writes `--ca-font-size-display-1/2/3`
- **Progress** `--ca-progress-track` `--ca-progress-bar` (theme key `components.progress`)
- **NotificationBell** `--ca-notif-width` (default 340px, capped at the viewport; the `width` prop sets it) `--ca-notif-body-lines` (default 4: lines of a row's body before it is cut)
- **Popover** `--ca-popover-padding` (default `--ca-space-4`; `--ca-space-2` with `density="compact"`, which adds the class `ca-popover-content--compact`) `--ca-popover-radius` (default `--ca-radius-lg`) `--ca-popover-max-width` (default 320px) `--ca-popover-bg` (default `--ca-overlay-bg`); theme key `components.popover` (`padding`, `radius`, `maxWidth`, `bg`)
- **Card** `--ca-card-bg` `--ca-card-radius` `--ca-card-border` `--ca-card-shadow` (`--ca-card-padding` and `--ca-card-gap` already existed)
- **SegmentedControl** `--ca-seg-item-{padding-x,font-size,line-height}` `--ca-seg-{sm,md}-item-{padding-x,font-size,line-height}`
- **PasswordStrength** `--ca-pwstrength-{gap,empty-bg,label-leading,label-tracking}` (theme key `components.passwordStrength`; props `layout`, `hideWhenEmpty`)
- **LocaleSwitcher** `--ca-locale-{height,font-weight,icon-size,chevron-size,padding-x,gap}` (theme key `components.localeSwitcher`: `height`, `weight`, `iconSize`, `chevronSize`, `paddingX`, `gap`); modifier `.ca-locale--sm` (prop `size="sm"`: `--ca-control-height-sm`, caption size); prop `icon` replaces the globe. A token wins over the size default; the 44px coarse-pointer hit area stays
- **EmptyState** `--ca-empty-padding` `--ca-empty-title-size` `--ca-empty-title-weight` `--ca-empty-title-leading` `--ca-empty-title-tracking` `--ca-empty-title-gap` `--ca-empty-icon-{bg,border,radius}` `--ca-empty-description-{size,leading,max-width}` `--ca-empty-actions-margin`; modifiers `.ca-empty--bare` (prop `bare`) and `.ca-empty--fill` (prop `actionsFill`)
- **SegmentedControl** `--ca-seg-item-{padding-x,font-size,line-height}` `--ca-seg-{sm,md}-item-{padding-x,font-size,line-height}` `--ca-seg-gap` (space between segments, default `0`); prop `sizing="content"` (`data-sizing="content"` on `.ca-seg`: segments as wide as their label, thumb placed from the measured segment, track scrolls on x when wider than its container); prop `overflow="stack"` (`[data-stacked]` on `.ca-seg` while the options are laid out as rows: no thumb, the selected `.ca-seg__item` is filled)
- **EmptyState** `--ca-empty-padding` `--ca-empty-title-size` `--ca-empty-title-weight`; modifiers `.ca-empty--bare` (prop `bare`) and `.ca-empty--fill` (prop `actionsFill`)
- **Breadcrumb** `--ca-breadcrumb-size` (default `--ca-font-size-caption`) `--ca-breadcrumb-line-height` (default inherited) `--ca-breadcrumb-tracking` (default inherited) `--ca-breadcrumb-link-radius` (default `0`); a `link` snippet's anchor is styled like `.ca-breadcrumb__link`

## InputGroup

`.ca-input-group`: joins a field (TextField, Select, NumberField) and Button / IconButton members into one row; inner corners squared, a one-border seam.

## Field, Fieldset, Label

`.ca-field` `.ca-field__description` `.ca-field__error` `.ca-fieldset` `.ca-fieldset__legend` `.ca-fieldset__description` `.ca-fieldset__body` `.ca-fieldset__error` `.ca-label` `.ca-label__req`; `data-invalid` on `.ca-field`. Reads the shared field tokens `--ca-field-gap`, `--ca-field-label-leading`, `--ca-field-label-tracking`, `--ca-field-hint-leading`, `--ca-field-hint-color`, `--ca-field-required-color`.

## TreeView

`.ca-tree` `.ca-tree__group` `.ca-tree__item` `.ca-tree__row` `.ca-tree__toggle` `.ca-tree__label`; tokens `--ca-tree-row-h` `--ca-tree-indent`; state from `aria-expanded`, `aria-selected`, `aria-disabled`, `aria-busy` on `.ca-tree__item`. `.ca-tree__content` (with `item`)

## Tour

`.ca-tour` `.ca-tour__head` `.ca-tour__title` `.ca-tour__body` `.ca-tour__foot` `.ca-tour__progress` `.ca-tour__actions` `.ca-tour__primary`; token `--ca-tour-width`; `data-ca-tour-target` on the current step's target (the ring).

## Rating

`.ca-rating` `.ca-rating--sm` `.ca-rating--md` `.ca-rating--readonly` `.ca-rating__label` `.ca-rating__stars` `.ca-rating__option` `.ca-rating__option--half` `.ca-rating__input` `.ca-rating__glyph` `.ca-rating__glyph--fill` `.ca-rating__star`; tokens `--ca-rating-size` `--ca-rating-color` `--ca-rating-empty`; hooks `data-on` (a lit option), `data-disabled`.

## Focus and edges (core)

Edges by intent (`tokens.css`, declared on `:root` and `[data-theme-scope]`, each with a pair in the contrast registry): `--ca-edge-boundary` (the edge of a control nothing else marks: empty field, checkbox box; 3:1; `--ca-field-border-color` and the underline field read it), `--ca-edge-separator` (a divider inside one surface; `Divider` reads it), `--ca-edge-surface` (the outline of a card or layer, read by the solid and flat materials and `.ca-surface`; set it to `transparent` to separate by tone and elevation alone), `--ca-edge-focus` (the keyboard ring colour, read by the one ring in `base.css`), `--ca-edge-selected` (the marker of a selected or on state; `--ca-state-indicator` is its alias; set it apart from the ring to tell them apart by colour) and `--ca-edge-error` (the border of a field in error; `TextField` and the date fields read it). They default to the `--ca-outline-*`, `--ca-focus-ring` and `--ca-semantic-error` they name, so a theme that sets those moves them too. `codeatlas-ui lint` reports `own-edge` (an edge that reads `--ca-outline-*` directly), `outline-none` and `edge-state` (`:hover` or `:active` changing a border or outline).

One focus ring: `--ca-focus-offset` on an element sets where its ring sits (not inherited; a component declares geometry, never its own ring). `data-ca-ring` on a wrapper draws that ring on the box that wraps a control whose native input is hidden (`:has(:focus-visible)`); `Checkbox`, `Switch`, `RadioGroup`, `ChipGroup`, `Rating` and `ColorField` carry it. A control reset with `all: unset` takes the ring back with `outline: revert-layer; outline-offset: revert-layer`. `data-ca-edge` marks a control with a visible border: focused from the keyboard its border takes the ring colour and the ring sits flush on it (offset 0), one edge instead of a border, a gap and a second edge; the attribute is all it takes (base.css recolours the border). `data-ca-scroller` (set by `scrollFocusable`) draws the ring inside. An option or menu item under the keyboard is a fill in `--ca-focus-ring` with its text in `--ca-focus-ring-contrast`. Focus on a container that is not operated (a dialog panel, `main`, or a `tabindex="-1"` section, heading, alert or plain `div`) draws no ring; Tab stops and roving items of any role keep it.

## StageGrid

`.ca-stage` `.ca-stage__cell` `.ca-stage__grid` `.ca-stage__main` `.ca-stage__more` `.ca-stage__spot` `.ca-stage__strip` `.ca-stage__thumb`. `data-layout="gallery|spotlight|sidebar"` on the root, `data-stage-key` (the tile `id`) and `data-focused` on a cell, `data-side="bottom|end"` on `.ca-stage__spot`. Dynamic custom properties written from the measured box: `--ca-stage-w` and `--ca-stage-h` (one tile of the gallery), `--ca-stage-gap`, `--ca-stage-main-w`, `--ca-stage-main-h`, `--ca-stage-strip-w`, `--ca-stage-strip-h`. A cell sizes its tile: give a custom tile `width: 100%; height: 100%`.

## StageTile

`.ca-stage-tile` `.ca-stage-tile__actions` `.ca-stage-tile__bar` `.ca-stage-tile__btn` `.ca-stage-tile__live` `.ca-stage-tile__media` `.ca-stage-tile__name` `.ca-stage-tile__ring`. `data-stage-tile` marks the tile (the grid's keyboard navigation reads it); state on the root: `data-speaking`, `data-muted`, `data-live`. The ring is a border whose `opacity` changes (compositor only); the name bar and the buttons are solid scrims, never a backdrop blur. Colours: the ring is `--ca-semantic-success`, `Highlight` in forced colors.

On-media colours, set on `.ca-stage-tile`: `--ca-stage-tile-fg` (default white) and `--ca-stage-tile-bg` (default black) for the name bar and the action buttons.

## CallControls, CallToggle

`.ca-call-controls` `.ca-call-toggle`. `aria-pressed` on a toggle, `data-danger` on the hang-up, `data-compact` for the 36 px size (44 px, `--ca-touch-target`, otherwise).

## TitleRow

`.ca-title-row` `.ca-title-row__slot` `.ca-title-row__title`. `data-os="macos|windows|linux"`, `data-tiling`, `data-opaque`, `data-caption-start` and `data-caption-end` (the row has no padding on that side, so the buttons reach the window edge) on the root; `data-tauri-drag-region` on the row and the title. Tokens: `--ca-title-row` (row height; 32 px Windows, 38 px macOS, 40 px Linux, set with zero specificity: override it on the row), `--ca-window-pad` (inline padding on a side without caption buttons, default `--ca-space-3`), `--ca-traffic-lights` (width reserved for the macOS traffic lights, default 78px). Controls inside are `-webkit-app-region: no-drag`.

## CaptionButtons

`.ca-captions` `.ca-caption` `.ca-caption__glyph`. `data-glyphs="windows|symbolic"` on `.ca-captions`, `data-kind="minimize|maximize|close"` on a button; `data-state="hover|press"` on the maximize button while the native window reports it (`maximizeState`, Windows 11 snap layouts), drawn as `:hover` / `:active`. `--ca-caption-width` (46 px Windows, 36 px symbolic) is the hit area's width; its height is the row's.

Tokens: `--ca-caption-hit` (the symbolic glyph's disc, default `24px`).

## AppMenu

A `DropdownMenu` behind an `IconButton`: it has no class of its own, see `DropdownMenu` and `IconButton`.

## SceneHost

`.ca-scene-host`. `data-state="fallback|live|failed"` and `data-paused` while the scene should stop its loop.

A ring with a colour of its own (a close button on a coloured alert, a control on a dark stage) is the same ring with a scoped `--ca-edge-focus` (`currentColor`, `oklch(1 0 0)`) on the element or its container; a radius or a background that changes on focus belongs on the element at rest, not in a `:focus-visible` rule. A field draws its focus on its own box: `data-ca-field-ring` marks it (the control itself, such as a `Select` trigger, or the wrapper around a text-entry control; `TextField`, `TextArea`, `NumberField`, `Select`, `Combobox` and the date fields carry it), the border takes the ring colour and a ring-wide halo turns on, `--ca-field-ring` on the box sets that colour (the error colour for a field in error), and forced colors draws an outline in the system colour. An anchored layer (`.ca-floating`) and the rows of a menu take focus from the layer engine and draw no ring; the controls inside a layer keep it.

## Style sheets (materials, surface, marks, base, utilities)

Classes the sheets add, listed with their sheet in `parts.json` (`stylesheets`) and accepted by `codeatlas-ui workarounds`:

- `base.css`: `.ca-selectable` (text selection and the context menu back inside `nativeFeel()` chrome), `.ca-init` (the theme script sets it on `<html>` while the theme loads: no transition or animation).
- `prose.css`: `.ca-prose-anchor` (the `#` link before a heading inside `.ca-prose`).
- `marks.css`: `.ca-mark-underline` (a hand-drawn underline), `.ca-mark-note` (a hand-written note with an arrow).
- `utilities.css`, table rows: `.ca-row-actions` (row actions shown on hover and focus), `.ca-row--selected`, `.ca-col-check` (the selection column), `.ca-col-actions` (the actions column).
- `utilities.css`, buttons: `.ca-btn-danger`, `.ca-btn-danger-ghost`, `.ca-pricing-cta`.
- `utilities.css`, rail: `.ca-rail-avatar`, `.ca-rail-btn--danger`.
- `utilities.css`, avatar block of a profile form: `.ca-avatar-row`, `.ca-avatar-meta`, `.ca-avatar-hint`.
- `utilities.css`, a dynamic bar: `.ca-bar-fill` (width from `--bar-w`), `.ca-bar-fill--warn`; and a compact header bar: `.ca-bar`, `.ca-bar__lead`, `.ca-bar__title`, `.ca-bar__sub` (hidden below a 600px container).
- `utilities.css`: `.ca-hit` (an invisible hit area of at least `--ca-target-min`, 24px, on a fine pointer and `--ca-touch-target` under a coarse one, drawn on `::after` without changing the box).
- `utilities.css`: `.ca-sr-only--shell` (the page `<h1>` of `PageShell`, `AppForm`, `AppList` and `AppSettings` inside the app shell, visually hidden below 900px where the mobile header shows the title).

Variables the global sheets read, each declared once on its rule and overridable from an app rule: `--ca-glow-blur` (`.glass-glow` halo blur, `16px`), `--ca-surface-flood` (how far the hover and press tint of an interactive surface paints, `999px`), `--ca-grain-jitter` (the step of the animated grain, `5px`), `--ca-mark-underline-gap` (gap above a hand-drawn underline, `0.06em`), `--ca-search-field-min` and `--ca-search-field-max` (width range of `.ca-search-field`, `180px` to `320px`), `--ca-zoom-floor` (`16px`, the font size below which iOS Safari zooms into a focused field; set on text inputs, `DocsSearch`, `PinInput`, the flow select, the pagination select and the static form control).

## TimePlayer

`.ca-time-player` `.ca-time-player__head` `.ca-time-player__label` `.ca-time-player__now` `.ca-time-player__controls` `.ca-time-player__speed`

## MoodCheckin

`.ca-mood` `.ca-mood__question` `.ca-mood__scale` `.ca-mood__step` (`data-tone`) `.ca-mood__word` `.ca-mood__status` `.ca-mood__status--error`; `.ca-pulse` `.ca-pulse__head` `.ca-pulse__title` `.ca-pulse__answered` `.ca-pulse__note` `.ca-pulse__steps` `.ca-pulse__step` `.ca-pulse__word` `.ca-pulse__bar` `.ca-pulse__fill` `.ca-pulse__count`

## OrgChart

`.ca-org` (`data-layout`) `.ca-org__tools` `.ca-org__percent` `.ca-org__view` `.ca-org__tree` `.ca-org__group` `.ca-org__item` `.ca-org__card` `.ca-org__body` `.ca-org__toggle` `.ca-org__empty` `.ca-org__skeleton` `.ca-org__search` `.ca-org__result` `.ca-org__grip` `.ca-org__top` `.ca-org__ghost` `.ca-org__why` `.ca-org__targets` `.ca-org__target`; tokens `--ca-org-card-width` `--ca-org-height`

## MapStage points (`@codeatlasdev/ui/map/points`)

`.ca-map-points` `.ca-map-points__name`

## VideoCover (`@codeatlasdev/ui/media/extras`)

`.ca-video__cover` `.ca-video__cover--default` `.ca-video__cover-title`

## VideoShortcuts

`.ca-video__keys` `.ca-video__keys-head` `.ca-video__keys-title` `.ca-video__keys-list`

## PeriodStepper

`.ca-period` `.ca-period__step` `.ca-period__label` `.ca-period__year`; `data-granularity="day|week|month|year"`; `--ca-period-label-width`.

## AccountMenu panel and CrashBoundary

`.ca-account-menu__trigger` `.ca-account-menu__popover` `.ca-account-menu__panel` `.ca-account-menu__highlight` `.ca-account-menu__identity` `.ca-account-menu__name` `.ca-account-menu__role` `.ca-account-menu__email` `.ca-account-menu__context` `.ca-account-menu__list` `.ca-account-menu__row` `.ca-account-menu__label` `.ca-account-menu__shortcut` `.ca-account-menu__picker` `.ca-account-menu__picker-title` `.ca-account-menu__ask` `.ca-account-menu__done` `.ca-account-menu__end`. Variable: `--ca-account-menu-width`.

`.ca-crash` `.ca-crash__message` `.ca-crash__retry`: the fallback of `CrashBoundary` before the error page loads.
