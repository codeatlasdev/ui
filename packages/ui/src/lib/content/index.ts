// @codeatlasdev/ui/content: a document of blocks (schema, editor, page, PDF, version diff, draft).
export { default as BlockEditor } from "./BlockEditor.svelte";
export { default as BlockRenderer } from "./BlockRenderer.svelte";
export {
	type Block,
	type BlockDef,
	type BlockIssue,
	type BlockLabels,
	type BlockOf,
	type BlockSet,
	blockText,
	type ContentBlock,
	contentBlocks,
	defineBlocks,
	emptyValue,
	type Field,
	type FieldValue,
	inlineText,
	newBlockId,
} from "./blocks.js";
export { type BlockChange, type BlockDiffEntry, diffBlocks } from "./diff.js";
export {
	BlockConflictError,
	type BlockDraft,
	type BlockDraftOptions,
	createBlockDraft,
	type Draft,
} from "./draft.js";
export { type PdfOptions, renderBlocksToPdf } from "./pdf.js";
export { duplicateBlock, insertBlock, moveBlock, removeBlock } from "./state.js";
export { default as VersionDiff } from "./VersionDiff.svelte";
