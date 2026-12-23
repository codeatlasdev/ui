// The theme engine as the package root exports it (`index.ts` re-exports this whole module).
export type { BuiltinPresetSource } from "./builtins.js";
export { BUILTIN_PRESETS } from "./builtins.js";
export type { PresetContrastIssue } from "./contrast.js";
export { checkTokens, presetContrastIssues } from "./contrast.js";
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
} from "./define.js";
export {
	defineTheme,
	designDefaults,
	designTokens,
	missingAliases,
	presetTokens,
	themeCSS,
} from "./define.js";
export type {
	CaTokenName,
	CaTokenRegistry,
	ColorValue,
	PresetTokenGroups,
	TokenValue,
} from "./preset-tokens.js";
export { type CatTone, catTones } from "./cat-tones.js";
export type { DesignStyle, DesignStyleId } from "./styles.js";
export { DESIGN_STYLES, designStyle, mergeTheme } from "./styles.js";
export type { Prepaint, ThemeOptions } from "../integrations/head/theme-script.js";
