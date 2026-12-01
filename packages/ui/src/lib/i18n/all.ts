// ─── Full catalog — opt-in ───────────────────────────────────────────────────
//
// Every group at once. Components never import this (they import the groups they read); it backs
// the public `getMessages` / `useT()` (see `use-t.svelte.ts`) and the `Messages` type. Because it names every group, a
// bundle that imports it ships the whole catalog: tree-shaking drops it when unused.

import { accountMenu } from "./groups/accountMenu.js";
import { activityStrip } from "./groups/activityStrip.js";
import { aiChat } from "./groups/aiChat.js";
import { alert } from "./groups/alert.js";
import { alertDialog } from "./groups/alertDialog.js";
import { appForm } from "./groups/appForm.js";
import { appList } from "./groups/appList.js";
import { appSettings } from "./groups/appSettings.js";
import { appShell } from "./groups/appShell.js";
import { audioPlayer } from "./groups/audioPlayer.js";
import { autosave } from "./groups/autosave.js";
import { availabilityBar } from "./groups/availabilityBar.js";
import { avatar } from "./groups/avatar.js";
import { avatarGroup } from "./groups/avatarGroup.js";
import { badge } from "./groups/badge.js";
import { betaBadge } from "./groups/betaBadge.js";
import { boundary } from "./groups/boundary.js";
import { breadcrumb } from "./groups/breadcrumb.js";
import { button } from "./groups/button.js";
import { calendar } from "./groups/calendar.js";
import { canvas } from "./groups/canvas.js";
import { carousel } from "./groups/carousel.js";
import { charts } from "./groups/charts.js";
import { chat } from "./groups/chat.js";
import { checkoutSteps } from "./groups/checkoutSteps.js";
import { chip } from "./groups/chip.js";
import { clampedText } from "./groups/clampedText.js";
import { codeSnippet } from "./groups/codeSnippet.js";
import { collectionGroup } from "./groups/collectionGroup.js";
import { colorField } from "./groups/colorField.js";
import { colorPicker } from "./groups/colorPicker.js";
import { combobox } from "./groups/combobox.js";
import { commandPalette } from "./groups/commandPalette.js";
import { commerce } from "./groups/commerce.js";
import { common } from "./groups/common.js";
import { composer } from "./groups/composer.js";
import { consentBanner } from "./groups/consentBanner.js";
import { consentScreen } from "./groups/consentScreen.js";
import { content } from "./groups/content.js";
import { copyButton } from "./groups/copyButton.js";
import { copyField } from "./groups/copyField.js";
import { cornerAssistant } from "./groups/cornerAssistant.js";
import { countdownRing } from "./groups/countdownRing.js";
import { dataTable } from "./groups/dataTable.js";
import { dateRangePicker } from "./groups/dateRangePicker.js";
import { dialog } from "./groups/dialog.js";
import { displayOptions } from "./groups/displayOptions.js";
import { docs } from "./groups/docs.js";
import { drawer } from "./groups/drawer.js";
import { editableList } from "./groups/editableList.js";
import { editableRow } from "./groups/editableRow.js";
import { editableSection } from "./groups/editableSection.js";
import { editor } from "./groups/editor.js";
import { emoji } from "./groups/emoji.js";
import { envBanner } from "./groups/envBanner.js";
import { errorPage } from "./groups/errorPage.js";
import { eventCalendar } from "./groups/eventCalendar.js";
import { exportMenu } from "./groups/exportMenu.js";
import { externalLink } from "./groups/externalLink.js";
import { feedbackPanel } from "./groups/feedbackPanel.js";
import { feedList } from "./groups/feedList.js";
import { fieldCounter } from "./groups/fieldCounter.js";
import { fileUpload } from "./groups/fileUpload.js";
import { filterBar } from "./groups/filterBar.js";
import { flowEditor } from "./groups/flowEditor.js";
import { forms } from "./groups/forms.js";
import { gestures } from "./groups/gestures.js";
import { helpOffer } from "./groups/helpOffer.js";
import { hotkeys } from "./groups/hotkeys.js";
import { imageCrop } from "./groups/imageCrop.js";
import { infoTip } from "./groups/infoTip.js";
import { installPrompt } from "./groups/installPrompt.js";
import { kanban } from "./groups/kanban.js";
import { kit } from "./groups/kit.js";
import { kpiCard } from "./groups/kpiCard.js";
import { lightbox } from "./groups/lightbox.js";
import { liveList } from "./groups/liveList.js";
import { localeSwitcher } from "./groups/localeSwitcher.js";
import { map } from "./groups/map.js";
import { mapDraw } from "./groups/mapDraw.js";
import { masterDetail } from "./groups/masterDetail.js";
import { mediaGrid } from "./groups/mediaGrid.js";
import { mobilePane } from "./groups/mobilePane.js";
import { monthPicker } from "./groups/monthPicker.js";
import { motionStage } from "./groups/motionStage.js";
import { notificationBell } from "./groups/notificationBell.js";
import { notificationCenter } from "./groups/notificationCenter.js";
import { notificationPrefs } from "./groups/notificationPrefs.js";
import { numberField } from "./groups/numberField.js";
import { offline } from "./groups/offline.js";
import { onboarding } from "./groups/onboarding.js";
import { pageBack } from "./groups/pageBack.js";
import { pageFrame } from "./groups/pageFrame.js";
import { pageShell } from "./groups/pageShell.js";
import { pagination } from "./groups/pagination.js";
import { passwordStrength } from "./groups/passwordStrength.js";
import { policyGate } from "./groups/policyGate.js";
import { presence } from "./groups/presence.js";
import { previewStage } from "./groups/previewStage.js";
import { propertyList } from "./groups/propertyList.js";
import { qrCode } from "./groups/qrCode.js";
import { rail } from "./groups/rail.js";
import { rangeHistogram } from "./groups/rangeHistogram.js";
import { rating } from "./groups/rating.js";
import { releaseNotes } from "./groups/releaseNotes.js";
import { resizablePanels } from "./groups/resizablePanels.js";
import { room } from "./groups/room.js";
import { screen } from "./groups/screen.js";
import { screenCapture } from "./groups/screenCapture.js";
import { searchField } from "./groups/searchField.js";
import { select } from "./groups/select.js";
import { sheet } from "./groups/sheet.js";
import { shellBar } from "./groups/shellBar.js";
import { shortcut } from "./groups/shortcut.js";
import { skipLink } from "./groups/skipLink.js";
import { slider } from "./groups/slider.js";
import { sortableList } from "./groups/sortableList.js";
import { soundToggle } from "./groups/soundToggle.js";
import { spinner } from "./groups/spinner.js";
import { splashScreen } from "./groups/splashScreen.js";
import { staticSite } from "./groups/staticSite.js";
import { stepper } from "./groups/stepper.js";
import { stepWizard } from "./groups/stepWizard.js";
import { stories } from "./groups/stories.js";
import { table } from "./groups/table.js";
import { textField } from "./groups/textField.js";
import { themeToggle } from "./groups/themeToggle.js";
import { timePicker } from "./groups/timePicker.js";
import { toast } from "./groups/toast.js";
import { toolbar } from "./groups/toolbar.js";
import { tour } from "./groups/tour.js";
import { trendBadge } from "./groups/trendBadge.js";
import { turnstile } from "./groups/turnstile.js";
import { videoPlayer } from "./groups/videoPlayer.js";
import { virtualKeyboard } from "./groups/virtualKeyboard.js";
import { virtualList } from "./groups/virtualList.js";
import { whiteboard } from "./groups/whiteboard.js";
import { windowChrome } from "./groups/windowChrome.js";
import { workspaceFrame } from "./groups/workspaceFrame.js";

export const groups = {
	common,
	content,
	editor,
	composer,
	accountMenu,
	aiChat,
	alert,
	autosave,
	alertDialog,
	appForm,
	kpiCard,
	appList,
	appSettings,
	appShell,
	avatar,
	avatarGroup,
	button,
	shortcut,
	skipLink,
	badge,
	betaBadge,
	infoTip,
	trendBadge,
	boundary,
	breadcrumb,
	calendar,
	canvas,
	flowEditor,
	whiteboard,
	workspaceFrame,
	dateRangePicker,
	timePicker,
	monthPicker,
	chip,
	clampedText,
	tour,
	rating,
	codeSnippet,
	colorField,
	colorPicker,
	combobox,
	commandPalette,
	copyButton,
	copyField,
	externalLink,
	exportMenu,
	liveList,
	hotkeys,
	feedList,
	kanban,
	displayOptions,
	dataTable,
	dialog,
	docs,
	drawer,
	emoji,
	errorPage,
	eventCalendar,
	fieldCounter,
	fileUpload,
	filterBar,
	forms,
	gestures,
	cornerAssistant,
	countdownRing,
	envBanner,
	checkoutSteps,
	collectionGroup,
	commerce,
	qrCode,
	policyGate,
	presence,
	consentBanner,
	installPrompt,
	offline,
	lightbox,
	masterDetail,
	mobilePane,
	notificationBell,
	notificationPrefs,
	onboarding,
	notificationCenter,
	numberField,
	pageBack,
	pageShell,
	pageFrame,
	pagination,
	passwordStrength,
	previewStage,
	table,
	soundToggle,
	staticSite,
	resizablePanels,
	releaseNotes,
	searchField,
	select,
	screen,
	sheet,
	shellBar,
	slider,
	sortableList,
	editableRow,
	editableList,
	editableSection,
	propertyList,
	spinner,
	splashScreen,
	stepper,
	stepWizard,
	textField,
	themeToggle,
	toast,
	toolbar,
	turnstile,
	map,
	mapDraw,
	carousel,
	chat,
	audioPlayer,
	imageCrop,
	screenCapture,
	videoPlayer,
	consentScreen,
	feedbackPanel,
	helpOffer,
	stories,
	motionStage,
	localeSwitcher,
	mediaGrid,
	virtualKeyboard,
	room,
	windowChrome,
	virtualList,
	charts,
	activityStrip,
	availabilityBar,
	rangeHistogram,
	rail,
	kit,
};

// ─── Public full-catalog API ─────────────────────────────────────────────────

import { getGroup, type Locale, type Messages, type MessagesOverride } from "./catalog.js";

const all = Object.values(groups);

/** Messages for a locale, with optional deep overrides. Pure, so safe on the server. */
export function getMessages(id: Locale, override?: MessagesOverride): Messages {
	return Object.fromEntries(all.map((g) => [g.id, getGroup(g, id, override)])) as Messages;
}
