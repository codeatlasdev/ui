// The Chat API besides the components (re-exported by the package root).
export { type ApprovalGate, createApprovalGate, type ToolApproved } from "./approval-gate.js";
export type {
	ChatErrorCode,
	ChatSource,
	ChatThread,
	Feedback,
	PromptSuggestion,
	Reaction,
	StreamStatus,
	ToolDenied,
	ToolPart,
	ToolPartState,
	ToolRisk,
	ToolState,
} from "./chat.js";
export { hostOf, retryTurn, safeHref, trimFailedTurn } from "./chat.js";
export type {
	ComposerSuggestion,
	ComposerTrigger,
	FileRejection,
	FoundTrigger,
} from "./composer.js";
export {
	applyTrigger,
	clearDraft,
	clearDrafts,
	createTypingThrottle,
	findTrigger,
	readDraft,
	writeDraft,
} from "./composer.js";
