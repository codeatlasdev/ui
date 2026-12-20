// ─── @codeatlasdev/ui — barrel export ────────────────────────────────────────
//
// CSS — import ONCE in your root layout (includes materials, themes, utilities):
//   import '@codeatlasdev/ui/styles/global.css';
//
// ─────────────────────────────────────────────────────────────────────────────
// WHICH LAYOUT TO USE:
//
//   AppList     → list/CRUD fullscreen (table + pagination footer)
//   AppForm     → create/edit form (header + body + sticky footer)
//   AppSettings → settings with side nav (GitHub/Vercel style)
//   PageShell   → dashboard, reports, free content (normal scroll)
//   PageFrame   → map-first apps: a panel over a live stage (map, canvas), reports the covered area
//
// ─────────────────────────────────────────────────────────────────────────────

export { default as Accordion } from "./components/Accordion/Accordion.svelte";
export { default as AccordionItem } from "./components/Accordion/AccordionItem.svelte";
export type { AccountMenuItem } from "./components/AccountMenu/AccountMenu.svelte";
export { default as AccountMenu } from "./components/AccountMenu/AccountMenu.svelte";
export type { ActivityStripItem } from "./components/ActivityStrip/ActivityStrip.svelte";
export { default as ActivityStrip } from "./components/ActivityStrip/ActivityStrip.svelte";
export type { DiffBarsItem } from "./components/ActivityStrip/DiffBars.svelte";
export { default as DiffBars } from "./components/ActivityStrip/DiffBars.svelte";
export { default as Alert } from "./components/Alert/Alert.svelte";
export { default as AlertDialog } from "./components/AlertDialog/AlertDialog.svelte";
export { default as AppForm } from "./components/AppForm/AppForm.svelte";
// ── PAGE LAYOUTS (use these to compose screens) ───────────────────────────────
export { default as AppList } from "./components/AppList/AppList.svelte";
export { default as AppSettings } from "./components/AppSettings/AppSettings.svelte";
export type { ActionBarItem } from "./components/AppShell/ActionBar.svelte";
export { default as ActionBar } from "./components/AppShell/ActionBar.svelte";
// ── APP SHELL (authenticated root layout) ────────────────────────────────────
export { default as AppShellLayout } from "./components/AppShell/AppShellLayout.svelte";
export { default as BottomNav } from "./components/AppShell/BottomNav.svelte";
export { default as LargeTitleHeader } from "./components/AppShell/LargeTitleHeader.svelte";
export { default as MobileHeader } from "./components/AppShell/MobileHeader.svelte";
export { default as NavItemMenu } from "./components/AppShell/NavItemMenu.svelte";
export { default as NavMoreSheet } from "./components/AppShell/NavMoreSheet.svelte";
export { default as NavReorder } from "./components/AppShell/NavReorder.svelte";
export { default as Panel } from "./components/AppShell/Panel.svelte";
export { default as PanelNavItem } from "./components/AppShell/PanelNavItem.svelte";
export { default as Rail } from "./components/AppShell/Rail.svelte";
export { default as RailGroup } from "./components/AppShell/RailGroup.svelte";
export { default as RailIcon } from "./components/AppShell/RailIcon.svelte";
export { default as RailList } from "./components/AppShell/RailList.svelte";
export { default as RailMore } from "./components/AppShell/RailMore.svelte";
export { default as RailTooltip } from "./components/AppShell/RailTooltip.svelte";
export { default as RouteHeader } from "./components/AppShell/RouteHeader.svelte";
export { default as SectionGroup } from "./components/AppShell/SectionGroup.svelte";
export { default as ShellContext } from "./components/AppShell/ShellContext.svelte";
export { default as TopNav } from "./components/AppShell/TopNav.svelte";
export type {
	NavBadgeTone,
	NavDestination,
	NavExtras,
	NavItem,
	NavModule,
	NavMoreGroup,
	NavMoreRow,
	NavMoreRowTone,
	NavMoreSheetProps,
	NavReorderEvent,
	NavReorderProps,
	NavSection,
	PanelOverride,
	PanelSlotContext,
	RailMoreProps,
	RailTooltipProps,
} from "./components/AppShell/types.js";
export {
	collectPaths,
	findActiveModuleIndex,
	firstModulePath,
	isItemActive,
	isNavSection,
} from "./components/AppShell/types.js";
export { findActiveItem, findActiveItemPath } from "./components/AppShell/nav-tree.js";
export { default as AspectRatio } from "./components/AspectRatio/AspectRatio.svelte";
export { default as AudioPlayer } from "./components/AudioPlayer/AudioPlayer.svelte";
export { default as AuthCard } from "./components/AuthLayout/AuthCard.svelte";
// ── AUTH LAYOUTS ───────────────────────────────────────────────────────────────
export { default as AuthLayout } from "./components/AuthLayout/AuthLayout.svelte";
export { default as AvailabilityBar } from "./components/AvailabilityBar/AvailabilityBar.svelte";
export type {
	AvailabilityInterval,
	AvailabilitySegment,
	AvailabilityStatus,
} from "./components/AvailabilityBar/segments.js";
// ── DISPLAY ───────────────────────────────────────────────────────────────────
export { default as Avatar } from "./components/Avatar/Avatar.svelte";
export { default as AvatarGroup } from "./components/Avatar/AvatarGroup.svelte";
export { default as Badge } from "./components/Badge/Badge.svelte";
export { default as BetaBadge } from "./components/BetaBadge/BetaBadge.svelte";
export type { BoundaryShape } from "./components/Boundary/Boundary.svelte";
export { default as Boundary } from "./components/Boundary/Boundary.svelte";
// ── GLASS SURFACES ────────────────────────────────────────────────────────────
export { default as Box } from "./components/Box/Box.svelte";
export { default as BrandMark } from "./components/BrandMark/BrandMark.svelte";
export type { BreadcrumbItem } from "./components/Breadcrumb/Breadcrumb.svelte";
export { default as Breadcrumb } from "./components/Breadcrumb/Breadcrumb.svelte";
// ── INPUTS ────────────────────────────────────────────────────────────────────
export { default as Button } from "./components/Button/Button.svelte";
export { default as IconButton } from "./components/Button/IconButton.svelte";
export type { ButtonVariant } from "./components/Button/variants.js";
export { default as ButtonGroup } from "./components/ButtonGroup/ButtonGroup.svelte";
export { default as Card } from "./components/Card/Card.svelte";
export { default as Carousel } from "./components/Carousel/Carousel.svelte";
export { default as CarouselItem } from "./components/Carousel/CarouselItem.svelte";
export { default as CenteredPage } from "./components/CenteredPage/CenteredPage.svelte";
export type { Channel } from "./components/ChannelLevels/ChannelLevels.svelte";
export { default as ChannelLevels } from "./components/ChannelLevels/ChannelLevels.svelte";
export { default as ApprovalCard } from "./components/Chat/ApprovalCard.svelte";
export type { ApprovalGate, ToolApproved } from "./components/Chat/approval-gate.js";
export { createApprovalGate } from "./components/Chat/approval-gate.js";
export { default as ChatError } from "./components/Chat/ChatError.svelte";
export { default as ChatThreadList } from "./components/Chat/ChatThreadList.svelte";
export { default as ComposerAttachment } from "./components/Chat/ComposerAttachment.svelte";
export { default as ComposerReply } from "./components/Chat/ComposerReply.svelte";
export type {
	ChatErrorCode,
	ChatSource,
	ChatThread,
	Feedback,
	PromptSuggestion,
	StreamStatus,
	ToolDenied,
	ToolPart,
	ToolPartState,
	ToolRisk,
	ToolState,
} from "./components/Chat/chat.js";
export { hostOf, retryTurn, safeHref, trimFailedTurn } from "./components/Chat/chat.js";
export type {
	ComposerSuggestion,
	ComposerTrigger,
	FileRejection,
	FoundTrigger,
} from "./components/Chat/composer.js";
export {
	applyTrigger,
	clearDraft,
	clearDrafts,
	createTypingThrottle,
	findTrigger,
	readDraft,
	writeDraft,
} from "./components/Chat/composer.js";
export { default as InlineCitation } from "./components/Chat/InlineCitation.svelte";
export { default as MessageComposer } from "./components/Chat/MessageComposer.svelte";
export { default as MessageFeedback } from "./components/Chat/MessageFeedback.svelte";
export { default as MessageRow } from "./components/Chat/MessageRow.svelte";
export type {
	GroupedMessage,
	MessageGroupOptions,
	MessageRun,
} from "./components/Chat/message-group.js";
export { groupMessages } from "./components/Chat/message-group.js";
export { default as PromptSuggestions } from "./components/Chat/PromptSuggestions.svelte";
export { default as ReactionBar } from "./components/Chat/ReactionBar.svelte";
export { default as Reasoning } from "./components/Chat/Reasoning.svelte";
export { default as RiskBadge } from "./components/Chat/RiskBadge.svelte";
export { default as Sources } from "./components/Chat/Sources.svelte";
export { default as StreamControls } from "./components/Chat/StreamControls.svelte";
export { default as ToolCallCard } from "./components/Chat/ToolCallCard.svelte";
export { default as TypingIndicator } from "./components/Chat/TypingIndicator.svelte";
export { default as Checkbox } from "./components/Checkbox/Checkbox.svelte";
export type { CheckoutStepItem } from "./components/CheckoutSteps/CheckoutSteps.svelte";
export { default as CheckoutSteps } from "./components/CheckoutSteps/CheckoutSteps.svelte";
export { default as Chip } from "./components/Chip/Chip.svelte";
export { default as ChipRow } from "./components/Chip/ChipRow.svelte";
export type { ChipGroupItem } from "./components/ChipGroup/ChipGroup.svelte";
export { default as ChipGroup } from "./components/ChipGroup/ChipGroup.svelte";
export { default as ClampedText } from "./components/ClampedText/ClampedText.svelte";
export { default as Collapsible } from "./components/Collapsible/Collapsible.svelte";
export { default as CollectionGroup } from "./components/CollectionGroup/CollectionGroup.svelte";
export { default as ColorField } from "./components/ColorField/ColorField.svelte";
export { default as ColorPicker } from "./components/ColorPicker/ColorPicker.svelte";
export type { ComboboxOption } from "./components/Combobox/Combobox.svelte";
export { default as Combobox } from "./components/Combobox/Combobox.svelte";
export type {
	CommandResult,
	PaletteCommand,
} from "./components/CommandPalette/CommandPalette.svelte";
export { default as CommandPalette } from "./components/CommandPalette/CommandPalette.svelte";
export { default as CommandPaletteTrigger } from "./components/CommandPalette/CommandPaletteTrigger.svelte";
export { default as ConsentBanner } from "./components/ConsentBanner/ConsentBanner.svelte";
export { default as Container } from "./components/Container/Container.svelte";
export { default as ContentLoader } from "./components/ContentLoader/ContentLoader.svelte";
export { default as ContextMenu } from "./components/ContextMenu/ContextMenu.svelte";
export { default as MenuHost } from "./components/ContextMenu/MenuHost.svelte";
export type {
	Menu,
	MenuEntry,
	MenuItemSpec,
	MenuSeparatorSpec,
	MenuTarget,
} from "./components/ContextMenu/menu.svelte.js";
export { createMenu } from "./components/ContextMenu/menu.svelte.js";
export { default as ConversationItem } from "./components/ConversationItem/ConversationItem.svelte";
export { default as CopyButton } from "./components/CopyButton/CopyButton.svelte";
export { default as CopyField } from "./components/CopyField/CopyField.svelte";
export { default as CornerAssistant } from "./components/CornerAssistant/CornerAssistant.svelte";
export { default as CountdownRing } from "./components/CountdownRing/CountdownRing.svelte";
export type {
	DateRange,
	DateRangePreset,
	DateRangePresetId,
	DateValue,
	TimeValue,
} from "./components/Date/index.js";
export {
	Calendar,
	CalendarDate,
	CalendarDateTime,
	DateField,
	DatePicker,
	DateRangePicker,
	getLocalTimeZone,
	MonthPicker,
	now,
	parseDate,
	parseDateTime,
	parseTime,
	RangeCalendar,
	Time,
	TimeField,
	TimePicker,
	today,
	ZonedDateTime,
} from "./components/Date/index.js";
export type { Device } from "./components/DeviceList/DeviceList.svelte";
export { default as DeviceList } from "./components/DeviceList/DeviceList.svelte";
// ── OVERLAYS & NAVIGATION ─────────────────────────────────────────────────────
export { default as Dialog } from "./components/Dialog/Dialog.svelte";
export type { DisplaySection } from "./components/DisplayOptions/DisplayOptions.svelte";
export { default as DisplayOptions } from "./components/DisplayOptions/DisplayOptions.svelte";
export {
	type DisplayOptionsState,
	type DisplayScalar,
	type DisplayStorage,
	type DisplayValue,
	type UseDisplayOptionsConfig,
	useDisplayOptions,
} from "./components/DisplayOptions/display-options.svelte.js";
export type { DisplayProperties, PropertyVisible } from "./components/DisplayOptions/properties.js";
export { default as Divider } from "./components/Divider/Divider.svelte";
export { default as Callout } from "./components/Docs/Callout.svelte";
export { default as CardGrid } from "./components/Docs/CardGrid.svelte";
export { default as CodeTab } from "./components/Docs/CodeTab.svelte";
export { type CodeTabItem, default as CodeTabs } from "./components/Docs/CodeTabs.svelte";
export { default as DocsHeader } from "./components/Docs/DocsHeader.svelte";
export { default as DocsNav } from "./components/Docs/DocsNav.svelte";
export { default as DocsSearch } from "./components/Docs/DocsSearch.svelte";
export { default as DocsShell } from "./components/Docs/DocsShell.svelte";
export { default as LinkCard } from "./components/Docs/LinkCard.svelte";
export { default as MethodBadge } from "./components/Docs/MethodBadge.svelte";
export { default as Steps } from "./components/Docs/Steps.svelte";
export type { DocsSearchResult } from "./components/Docs/search.js";
export { searchDocs } from "./components/Docs/search.js";
export { default as TableOfContents } from "./components/Docs/TableOfContents.svelte";
export type {
	DocsHeading,
	DocsNavGroup,
	DocsNavItem,
	DocsPagerLink,
	DocsSearchEntry,
	DocsSection,
} from "./components/Docs/types.js";
export { default as DndLayer } from "./components/DragAndDrop/DndLayer.svelte";
export { default as Drawer } from "./components/Drawer/Drawer.svelte";
export { default as DropdownMenu } from "./components/DropdownMenu/DropdownMenu.svelte";
export { default as DropdownMenuCheckboxItem } from "./components/DropdownMenu/DropdownMenuCheckboxItem.svelte";
export { default as DropdownMenuItem } from "./components/DropdownMenu/DropdownMenuItem.svelte";
export { default as DropdownMenuLabel } from "./components/DropdownMenu/DropdownMenuLabel.svelte";
export { default as DropdownMenuRadioGroup } from "./components/DropdownMenu/DropdownMenuRadioGroup.svelte";
export { default as DropdownMenuRadioItem } from "./components/DropdownMenu/DropdownMenuRadioItem.svelte";
export { default as DropdownMenuSeparator } from "./components/DropdownMenu/DropdownMenuSeparator.svelte";
export { default as DropdownMenuSub } from "./components/DropdownMenu/DropdownMenuSub.svelte";
export { default as DropdownMenuSubTrigger } from "./components/DropdownMenu/DropdownMenuSubTrigger.svelte";
export type { EditableListRowState } from "./components/EditableList/EditableList.svelte";
export { default as EditableList } from "./components/EditableList/EditableList.svelte";
export { default as EditableRow } from "./components/EditableRow/EditableRow.svelte";
export { default as DirtyGuardDialog } from "./components/EditableSection/DirtyGuardDialog.svelte";
export type { DirtyGuardOptions } from "./components/EditableSection/dirty-guard.svelte.js";
export { createDirtyGuard, DirtyGuard } from "./components/EditableSection/dirty-guard.svelte.js";
export type { EditableSectionField } from "./components/EditableSection/EditableSection.svelte";
export { default as EditableSection } from "./components/EditableSection/EditableSection.svelte";
export { default as EmojiButton } from "./components/EmojiPicker/EmojiButton.svelte";
export { default as EmojiPicker } from "./components/EmojiPicker/EmojiPicker.svelte";
export type { EmptySceneName } from "./components/EmptyState/EmptyScene.svelte";
export { default as EmptyScene, EMPTY_SCENES } from "./components/EmptyState/EmptyScene.svelte";
export { default as EmptyState } from "./components/EmptyState/EmptyState.svelte";
export { default as EnvBanner } from "./components/EnvBanner/EnvBanner.svelte";
export { default as TestAccountBanner } from "./components/EnvBanner/TestAccountBanner.svelte";
export { default as AccessDenied } from "./components/ErrorPage/AccessDenied.svelte";
export { default as ErrorPage } from "./components/ErrorPage/ErrorPage.svelte";
export { default as QueryError } from "./components/ErrorPage/QueryError.svelte";
export { default as RequirePermission } from "./components/ErrorPage/RequirePermission.svelte";
export { default as RouteError } from "./components/ErrorPage/RouteError.svelte";
export { default as ExportMenu } from "./components/ExportMenu/ExportMenu.svelte";
export { default as ExternalLink } from "./components/ExternalLink/ExternalLink.svelte";
export { default as FeedList } from "./components/FeedList/FeedList.svelte";
export { default as Field, type FieldControlProps } from "./components/Field/Field.svelte";
export { default as Fieldset } from "./components/Field/Fieldset.svelte";
export { default as Label } from "./components/Field/Label.svelte";
export { default as FileUpload } from "./components/FileUpload/FileUpload.svelte";
export { default as ActiveFilterChips } from "./components/FilterBar/ActiveFilterChips.svelte";
export { default as EmptyResults } from "./components/FilterBar/EmptyResults.svelte";
export { default as FilterBar } from "./components/FilterBar/FilterBar.svelte";
export type { ActiveFilter, FilterSpec, FilterValues } from "./components/FilterBar/filters.js";
export { activeFilters, clearedFilters } from "./components/FilterBar/filters.js";
export { default as FilterGroup } from "./components/FilterGroup/FilterGroup.svelte";
export { default as Flex } from "./components/Flex/Flex.svelte";
export { default as GlassAppBar } from "./components/GlassAppBar/GlassAppBar.svelte";
export { default as GlassCard } from "./components/GlassCard/GlassCard.svelte";
export { default as GlassSurface } from "./components/GlassSurface/GlassSurface.svelte";
// ── LAYOUT PRIMITIVES ─────────────────────────────────────────────────────────
export { default as Grid } from "./components/Grid/Grid.svelte";
export { default as Heading } from "./components/Heading/Heading.svelte";
export { default as Highlight } from "./components/Highlight/Highlight.svelte";
export { default as HoverCard } from "./components/HoverCard/HoverCard.svelte";
export { default as Image } from "./components/Image/Image.svelte";
export { default as InfoTip } from "./components/InfoTip/InfoTip.svelte";
export { default as InputGroup } from "./components/InputGroup/InputGroup.svelte";
export { default as InstalledWelcome } from "./components/InstallPrompt/InstalledWelcome.svelte";
export { default as InstallGuide } from "./components/InstallPrompt/InstallGuide.svelte";
export { default as InstallPrompt } from "./components/InstallPrompt/InstallPrompt.svelte";
export { default as CardChip } from "./components/Kanban/CardChip.svelte";
export { default as CardMeta } from "./components/Kanban/CardMeta.svelte";
export type {
	KanbanCardState,
	KanbanColumn,
	KanbanMove,
	KanbanMoveMany,
} from "./components/Kanban/Kanban.svelte";
export { default as Kanban } from "./components/Kanban/Kanban.svelte";
export { default as Kbd } from "./components/Kbd/Kbd.svelte";
export { default as KpiCard } from "./components/KpiCard/KpiCard.svelte";
export { default as KpiGrid } from "./components/KpiGrid/KpiGrid.svelte";
export { default as KpiSkeleton } from "./components/KpiGrid/KpiSkeleton.svelte";
export { BREAKPOINTS, mediaBelow, mediaUp } from "./components/Layout/breakpoints.js";
export type {
	Align,
	Columns,
	Direction,
	ElementTag,
	Justify,
	LayoutProps,
	PolymorphicAttributes,
	PolymorphicProps,
	Responsive,
	Space,
} from "./components/Layout/layout.js";
export type { LightboxItem } from "./components/Lightbox/Lightbox.svelte";
export { default as Lightbox } from "./components/Lightbox/Lightbox.svelte";
export { default as LiquidGlass } from "./components/LiquidGlass/LiquidGlass.svelte";
export { default as LiveList } from "./components/LiveList/LiveList.svelte";
export { default as LoadingBoundary } from "./components/LoadingBoundary/LoadingBoundary.svelte";
export { default as LocaleSwitcher } from "./components/LocaleSwitcher/LocaleSwitcher.svelte";
export { default as MasterDetail } from "./components/MasterDetail/MasterDetail.svelte";
export type { MediaGridItem } from "./components/MediaGrid/MediaGrid.svelte";
export { default as MediaGrid } from "./components/MediaGrid/MediaGrid.svelte";
export { default as Menubar } from "./components/Menubar/Menubar.svelte";
export { default as MenubarMenu } from "./components/Menubar/MenubarMenu.svelte";
export { default as MessageBubble } from "./components/MessageBubble/MessageBubble.svelte";
export { default as MobilePane } from "./components/MobilePane/MobilePane.svelte";
export { default as MotionStage } from "./components/MotionStage/MotionStage.svelte";
export type { MotionCtx } from "./components/MotionStage/stage.svelte.js";
export { default as NavigationMenu } from "./components/NavigationMenu/NavigationMenu.svelte";
export { default as NavigationMenuItem } from "./components/NavigationMenu/NavigationMenuItem.svelte";
export { default as NavigationMenuLink } from "./components/NavigationMenu/NavigationMenuLink.svelte";
export { default as NavigationMenuSection } from "./components/NavigationMenu/NavigationMenuSection.svelte";
export { default as NewItemsPill } from "./components/NewItemsPill/NewItemsPill.svelte";
export type { NotificationItem } from "./components/NotificationBell/NotificationBell.svelte";
export { default as NotificationBell } from "./components/NotificationBell/NotificationBell.svelte";
export type {
	NotificationCenterItem,
	NotificationFilter,
} from "./components/NotificationCenter/NotificationCenter.svelte";
export { default as NotificationCenter } from "./components/NotificationCenter/NotificationCenter.svelte";
export { default as NumberField } from "./components/NumberField/NumberField.svelte";
export type { ChecklistStep } from "./components/OnboardingChecklist/OnboardingChecklist.svelte";
export { default as OnboardingChecklist } from "./components/OnboardingChecklist/OnboardingChecklist.svelte";
export { default as PageFrame } from "./components/PageFrame/PageFrame.svelte";
export { default as PageShell } from "./components/PageShell/PageShell.svelte";
export { default as Pagination } from "./components/Pagination/Pagination.svelte";
export { default as PasswordStrength } from "./components/PasswordStrength/PasswordStrength.svelte";
export type { PasswordScore } from "./components/PasswordStrength/score.js";
export { passwordScore } from "./components/PasswordStrength/score.js";
export { default as PinInput } from "./components/PinInput/PinInput.svelte";
export { default as PinPad } from "./components/PinPad/PinPad.svelte";
export { default as PolicyGate } from "./components/PolicyGate/PolicyGate.svelte";
export type { PolicyBlock } from "./components/PolicyGate/policy.js";
export { PolicyNotAcceptedError, parsePolicy } from "./components/PolicyGate/policy.js";
export { default as Popover } from "./components/Popover/Popover.svelte";
export { default as PresenceDot } from "./components/Presence/PresenceDot.svelte";
export type { PresencePerson } from "./components/Presence/PresenceList.svelte";
export { default as PresenceList } from "./components/Presence/PresenceList.svelte";
export { default as PreviewStage } from "./components/PreviewStage/PreviewStage.svelte";
export { default as PrintMark } from "./components/PrintMark/PrintMark.svelte";
export { default as Progress } from "./components/Progress/Progress.svelte";
export { default as PropertyList } from "./components/PropertyList/PropertyList.svelte";
export { default as PropertyRow } from "./components/PropertyList/PropertyRow.svelte";
export { default as PullToRefresh } from "./components/PullToRefresh/PullToRefresh.svelte";
export { default as PulseDot } from "./components/PulseDot/PulseDot.svelte";
export { default as QuietHoursField } from "./components/QuietHoursField/QuietHoursField.svelte";
export type { RadioItem } from "./components/RadioGroup/RadioGroup.svelte";
export { default as RadioGroup } from "./components/RadioGroup/RadioGroup.svelte";
export { default as RangeHistogram } from "./components/RangeHistogram/RangeHistogram.svelte";
export { default as Rating } from "./components/Rating/Rating.svelte";
export { default as RecordCell } from "./components/RecordList/RecordCell.svelte";
export { default as RecordList } from "./components/RecordList/RecordList.svelte";
export { default as RecordRow } from "./components/RecordList/RecordRow.svelte";
export { default as ReleaseTimeline } from "./components/ReleaseNotes/ReleaseTimeline.svelte";
export type { ReleaseChange, ReleaseNote } from "./components/ReleaseNotes/release-notes.js";
export { default as WhatsNewModal } from "./components/ReleaseNotes/WhatsNewModal.svelte";
export { default as ResizableHandle } from "./components/ResizablePanels/ResizableHandle.svelte";
export { default as ResizablePanel } from "./components/ResizablePanels/ResizablePanel.svelte";
export { default as ResizablePanels } from "./components/ResizablePanels/ResizablePanels.svelte";
export { default as Row } from "./components/Row/Row.svelte";
export { default as SchemeAsset } from "./components/SchemeAsset/SchemeAsset.svelte";
export type { ScreenBody, ScreenPane, ScreenRecipe } from "./components/Screen/recipes.js";
export { screenRecipes } from "./components/Screen/recipes.js";
export type {
	ScreenAction,
	ScreenDecision,
	ScreenKind,
	ScreenStatus,
} from "./components/Screen/Screen.svelte";
export { default as Screen } from "./components/Screen/Screen.svelte";
export { default as ScrollArea } from "./components/ScrollArea/ScrollArea.svelte";
export { default as ScrollRow } from "./components/ScrollRow/ScrollRow.svelte";
export { default as ScrollRowDivider } from "./components/ScrollRow/ScrollRowDivider.svelte";
export { default as ScrollRowGroup } from "./components/ScrollRow/ScrollRowGroup.svelte";
export { default as SearchField } from "./components/SearchField/SearchField.svelte";
export { default as Section } from "./components/Section/Section.svelte";
export { default as Select } from "./components/Select/Select.svelte";
export { default as CardListSkeleton } from "./components/SettingItem/CardListSkeleton.svelte";
export { default as ListSkeleton } from "./components/SettingItem/ListSkeleton.svelte";
export { default as SettingGroup } from "./components/SettingItem/SettingGroup.svelte";
export { default as SettingItem } from "./components/SettingItem/SettingItem.svelte";
export { default as Sheet } from "./components/Sheet/Sheet.svelte";
export { default as ShortcutsDialog } from "./components/ShortcutsDialog/ShortcutsDialog.svelte";
export { default as SiteHeader } from "./components/SiteHeader/SiteHeader.svelte";
export { default as Skeleton } from "./components/Skeleton/Skeleton.svelte";
export { default as SkipLink } from "./components/SkipLink/SkipLink.svelte";
export { default as Slider } from "./components/Slider/Slider.svelte";
export { default as SliderField } from "./components/SliderField/SliderField.svelte";
export type {
	SortableListReorder,
	SortableListRowState,
} from "./components/SortableList/SortableList.svelte";
export { default as SortableList } from "./components/SortableList/SortableList.svelte";
export { default as Spinner } from "./components/Spinner/Spinner.svelte";
export { default as SplashScreen } from "./components/SplashScreen/SplashScreen.svelte";
export { default as Stack } from "./components/Stack/Stack.svelte";
export { default as Stat } from "./components/Stat/Stat.svelte";
export { default as StatusChip } from "./components/StatusChip/StatusChip.svelte";
export type { StepItem } from "./components/Stepper/Stepper.svelte";
export { default as Stepper } from "./components/Stepper/Stepper.svelte";
export { default as StickyActions } from "./components/StickyActions/StickyActions.svelte";
export { default as StrikeThrough } from "./components/StrikeThrough/StrikeThrough.svelte";
export { default as Surface } from "./components/Surface/Surface.svelte";
export { default as SurfacePanel } from "./components/SurfacePanel/SurfacePanel.svelte";
export type { SwatchItem } from "./components/SwatchGroup/SwatchGroup.svelte";
export { default as SwatchGroup } from "./components/SwatchGroup/SwatchGroup.svelte";
export { default as Switch } from "./components/Switch/Switch.svelte";
// ── TABLE (listagens simples) ─────────────────────────────────────────────────
export {
	SimpleTable,
	TableGroupRow,
	TableRow,
	TableSortHeader,
	UserCell,
} from "./components/Table/index.js";
export { default as Tabs } from "./components/Tabs/Tabs.svelte";
export { default as TabsContent } from "./components/Tabs/TabsContent.svelte";
export { default as TabsList } from "./components/Tabs/TabsList.svelte";
export { default as TabsTrigger } from "./components/Tabs/TabsTrigger.svelte";
export { default as Text } from "./components/Text/Text.svelte";
export { default as TextArea } from "./components/TextArea/TextArea.svelte";
export { default as TextField } from "./components/TextField/TextField.svelte";
export { default as ThemeIsland } from "./components/ThemeIsland/ThemeIsland.svelte";
export { default as ThemeToggle } from "./components/ThemeToggle/ThemeToggle.svelte";
export type { TimelineItem } from "./components/Timeline/Timeline.svelte";
export { default as Timeline } from "./components/Timeline/Timeline.svelte";
export { default as Tip } from "./components/Tip/Tip.svelte";
// ── FEEDBACK ──────────────────────────────────────────────────────────────────
export { default as Toaster } from "./components/Toast/Toaster.svelte";
export { default as Toggle } from "./components/Toggle/Toggle.svelte";
export { default as SegmentedControl } from "./components/ToggleGroup/SegmentedControl.svelte";
export type { ToggleGroupItem } from "./components/ToggleGroup/ToggleGroup.svelte";
export { default as ToggleGroup } from "./components/ToggleGroup/ToggleGroup.svelte";
export { default as Toolbar } from "./components/Toolbar/Toolbar.svelte";
export { default as Tooltip } from "./components/Tooltip/Tooltip.svelte";
export { default as Tour, type TourStep } from "./components/Tour/Tour.svelte";
export { default as TreeView, type TreeNode } from "./components/TreeView/TreeView.svelte";
export { default as TrendBadge } from "./components/TrendBadge/TrendBadge.svelte";
// Form sections and items
export { default as FormSection } from "./components/templates/FormSection.svelte";
export type { KeyboardLayout } from "./components/VirtualKeyboard/keyboard.js";
export { default as VirtualKeyboard } from "./components/VirtualKeyboard/VirtualKeyboard.svelte";
export type {
	VirtualListAlign,
	VirtualListHandle,
} from "./components/VirtualList/VirtualList.svelte";
export { default as VirtualList } from "./components/VirtualList/VirtualList.svelte";
export type { FrameChip } from "./components/WorkspaceFrame/WorkspaceFrame.svelte";
export { default as WorkspaceFrame } from "./components/WorkspaceFrame/WorkspaceFrame.svelte";
export {
	emojiData,
	emojiLocale,
	pushRecent,
	readRecents,
	searchEmoji,
	withTone,
} from "./emoji/emoji.js";
export type { CustomEmoji, EmojiDataset, EmojiPick, EmojiRow, SkinTone } from "./emoji/types.js";
// ── STORES ────────────────────────────────────────────────────────────────────
export type { DeepPartial, Locale, Messages, MessagesOverride } from "./i18n/index.js";
export {
	getLocales,
	getMessages,
	I18nProvider,
	locale,
	registerLocale,
	setLocale,
	useLocale,
	useT,
} from "./i18n/index.js";
export type {
	Dnd,
	DndDropEvent,
	DndMessages,
	DndPosition,
	DraggableOptions,
	DropzoneOptions,
	SortableOptions,
	UseDndOptions,
} from "./primitives/index.js";
export { applyMove, useDnd } from "./primitives/index.js";
export type { LayerChange, LayerInfo, LayerKind } from "./primitives/layer.js";
export { dismissTopLayer, onLayerChange } from "./primitives/layer.js";
export type { BarEdge, BarOptions } from "./stores/bar-insets.svelte.js";
export { barInsets, fixedBar } from "./stores/bar-insets.svelte.js";
export type { ColorScheme, SurfaceStyle } from "./stores/color-scheme.svelte.js";
export { colorScheme } from "./stores/color-scheme.svelte.js";
export type { FabSide } from "./stores/fab-slot.svelte.js";
export { fabSlots, useFabSlot } from "./stores/fab-slot.svelte.js";
export type { HotkeyInfo, HotkeyOptions } from "./stores/hotkeys.svelte.js";
export { hotkeys, registerHotkey } from "./stores/hotkeys.svelte.js";
export { layers } from "./stores/layers.svelte.js";
export { perf } from "./stores/perf.svelte.js";
export { reducedMotion, reducedTransparency } from "./stores/reduced-motion.svelte.js";
export type { Breakpoint } from "./stores/responsive.svelte.js";
export { responsive } from "./stores/responsive.svelte.js";
export type { StageInsets } from "./stores/stage-insets.svelte.js";
export { stageInsets } from "./stores/stage-insets.svelte.js";
export type {
	ToastAction,
	ToastIcon,
	ToastItem,
	ToastOptions,
	ToastPosition,
	ToastPromiseOptions,
	ToastVariant,
} from "./stores/toast.svelte.js";
export { TOAST_MAX, toast } from "./stores/toast.svelte.js";
export { viewport } from "./stores/viewport.svelte.js";
export { pageVisibility } from "./stores/visibility.svelte.js";
export type { BuiltinPresetSource } from "./theme/builtins.js";
export { BUILTIN_PRESETS } from "./theme/builtins.js";
export type { PresetContrastIssue } from "./theme/contrast.js";
export { presetContrastIssues } from "./theme/contrast.js";
export type {
	AvatarTokens,
	ButtonSizeTokens,
	ButtonTokens,
	CardTokens,
	ComponentTokens,
	Density,
	ElevationModel,
	EmptyStateTokens,
	FieldTokens,
	FieldVariant,
	FontDescriptor,
	FontFallbackMetrics,
	FontSpec,
	GlassOptions,
	IconButtonTokens,
	KbdTokens,
	MotionOptions,
	Paper,
	PresetDefinition,
	PresetSizes,
	ResolvedTheme,
	SchemeColors,
	SegmentedTokens,
	SwitchSizeTokens,
	SwitchTokens,
	TextAreaTokens,
	ThemeDefinition,
	TypeRole,
	TypeRoleSpec,
	TypeScale,
	TypographyOptions,
} from "./theme/define.js";
export {
	defineTheme,
	designDefaults,
	designTokens,
	missingAliases,
	presetTokens,
	themeCSS,
} from "./theme/define.js";
export type {
	CaTokenName,
	CaTokenRegistry,
	ColorValue,
	PresetTokenGroups,
	TokenValue,
} from "./theme/preset-tokens.js";
export type { DesignStyle, DesignStyleId } from "./theme/styles.js";
export { DESIGN_STYLES, designStyle, mergeTheme } from "./theme/styles.js";
export type { ThemeOptions } from "./integrations/head/theme-script.js";
// ── TOKENS & UTILS ────────────────────────────────────────────────────────────
export * from "./tokens/index.js";
// ── THEME ─────────────────────────────────────────────────────────────────────
export type { BuiltinPresetId, PresetId } from "./tokens/presets.js";
export { THEME_PRESETS } from "./tokens/presets.js";
export type { HeadingLevel, IconComponent, IconProps, IconSource } from "./types.js";
export type { Politeness } from "./utils/announce.js";
export { announce } from "./utils/announce.js";
export type { Oklch, PaletteColor, WcagLevel } from "./utils/color.js";
export {
	contrast,
	extractPalette,
	formatColor,
	formatOklch,
	maxChroma,
	parseColorInput,
	pickBrand,
	toHex,
	toOklch,
	wcagLevel,
} from "./utils/color.js";
export type { HapticKind } from "./utils/haptic.js";
export { haptic } from "./utils/haptic.js";
export type { ImageFormat, ImageVariantUrl } from "./utils/image.js";
export {
	IMAGE_WIDTHS,
	imageSrcset,
	imageVariantUrl,
	placeholderBackground,
} from "./utils/image.js";
export type {
	BytesOptions,
	ClassValue,
	CompactMoneyOptions,
	CopyValues,
	CsvOptions,
	DateInZoneOptions,
	DateTimeInZoneOptions,
	ExportColumn,
	FieldState,
	FormatOptions,
	FormState,
	NameOptions,
	PercentOptions,
	RelativeTimeShortOptions,
	SearchItemsOptions,
	SearchKey,
	UrlAdapter,
	UrlParam,
	UrlSchema,
	UrlState,
	UrlValues,
	UseListStateOptions,
	UseListStateReturn,
	ValidationSchema,
} from "./utils/index.js";
export {
	cn,
	copyToClipboard,
	debounce,
	downloadFile,
	focusField,
	focusInvalid,
	foldText,
	formatBytes,
	formatCompanyName,
	formatCopy,
	formatCurrency,
	formatDate,
	formatDateInZone,
	formatDateTimeInZone,
	formatMoneyAxis,
	formatMoneyCompact,
	formatName,
	formatNumber,
	formatPercent,
	formatPhone,
	formatRelativeTime,
	formatRelativeTimeShort,
	formatTimeInZone,
	getInitials,
	historyUrl,
	monthLabels,
	phoneDigits,
	plural,
	readUrlState,
	searchItems,
	searchScore,
	setAppBadge,
	slugify,
	storageGet,
	storageRemove,
	storageSet,
	throttle,
	toCsv,
	toJson,
	uid,
	urlParam,
	useForm,
	useListState,
	useUrlState,
	writeUrlState,
} from "./utils/index.js";
export type { OverlayBridge, OverlayHistoryAdapter } from "./utils/overlay-history.js";
export { bridgeOverlaysToHistory, overlayStep } from "./utils/overlay-history.js";
export type { PerfMode, PerfPreference, PerfSignals } from "./utils/perf.js";
export { lowPerformance } from "./utils/perf.js";
export type { QuietHours } from "./utils/quiet-hours.js";
export { isQuietAt, quietHours } from "./utils/quiet-hours.js";
export type {
	BackAction,
	BackState,
	ResolvedRoute,
	RouteCommand,
	RouteCreate,
	RouteEntry,
	RouteMap,
	Routes,
} from "./utils/routes.js";
export { decideBack, defineRoutes } from "./utils/routes.js";
export type { FormattedShortcut, ShortcutNames } from "./utils/shortcut.js";
export { formatShortcut, isApplePlatform } from "./utils/shortcut.js";
export type { CueName, SoundProp } from "./utils/sound-bus.js";
export { soundBus } from "./utils/sound-bus.js";
export { emitAfterGesture, hasGesture, unlockOnGesture } from "./utils/sound-gesture.js";
export type { TabMemory, TabMemoryOptions, TabMove, TabStacks } from "./utils/tab-memory.js";
export { createTabMemory, decideTab, tabOf } from "./utils/tab-memory.js";
