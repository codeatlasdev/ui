// @codeatlasdev/ui/editor: a rich text editor with variables, and an email builder.
// RichTextEditor needs the optional peers `lexical`, `@lexical/rich-text` and `@lexical/history`.

export { readableOn } from "../utils/css-color.js";
export { default as EmailBuilder } from "./EmailBuilder.svelte";
export {
	defaultEmailDesign,
	type EmailDesign,
	type EmailSettings,
	emailBlocks,
	parseEmailDesign,
	renderEmailHtml,
	serializeEmailDesign,
} from "./email.js";
export type { EngineLoader } from "./engine.js";
export { default as RichTextEditor } from "./RichTextEditor.svelte";
export {
	matchVariables,
	parseRich,
	type RichDialect,
	type RichDoc,
	type RichSeg,
	renderRich,
	serializeRich,
	type Variable,
	variablesIn,
} from "./rich.js";
