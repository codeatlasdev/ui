// The words `themeFromPrompt` knows that name a colour or a knob. The moods live on the directions.

import { FONTS, stackOf } from "./fonts";
import type { StudioState } from "./studio-state";

// ─── Colours ─────────────────────────────────────────────────────────────────

/** Colour word → brand hex. Chosen to read as that colour and keep AA text on the generated scale. */
export const COLORS: Record<string, string> = {
	red: "#d63a3a",
	orange: "#e8742a",
	amber: "#d99a1a",
	yellow: "#e8c51a",
	lime: "#7fc11f",
	green: "#2f9e5b",
	emerald: "#10a373",
	teal: "#14a3a0",
	cyan: "#1aa7c9",
	sky: "#3b9be0",
	blue: "#2b5fd9",
	indigo: "#4b4bd6",
	violet: "#7a4de0",
	purple: "#9446d6",
	magenta: "#c92fa8",
	pink: "#e0509a",
	rose: "#e04669",
	brown: "#8a5a3a",
	slate: "#52627a",
	gray: "#6b7280",
	black: "#1a1a1a",
	white: "#e8e8ea",
};

/** Aliases (incl. Portuguese) → canonical colour word. */
export const COLOR_ALIASES: Record<string, string> = {
	grey: "gray",
	crimson: "red",
	scarlet: "red",
	vermelho: "red",
	vermelha: "red",
	laranja: "orange",
	dourado: "amber",
	golden: "amber",
	gold: "amber",
	amarelo: "yellow",
	amarela: "yellow",
	verde: "green",
	turquesa: "teal",
	turquoise: "teal",
	ciano: "cyan",
	navy: "blue",
	azul: "blue",
	roxo: "purple",
	roxa: "purple",
	lilac: "violet",
	lavender: "violet",
	violeta: "violet",
	fuchsia: "magenta",
	rosa: "pink",
	marrom: "brown",
	cinza: "gray",
	preto: "black",
	preta: "black",
	branco: "white",
	branca: "white",
};

// ─── Knob words ──────────────────────────────────────────────────────────────
// Words that name a knob rather than a mood. They apply on top of the direction.

const jetbrains = stackOf(FONTS.find((f) => f.id === "jetbrains-mono") as (typeof FONTS)[number]);

export const RULES: [words: string, patch: Partial<StudioState>][] = [
	["dark night noite escuro escura noturno midnight", { scheme: "dark" }],
	["light day claro clara dia bright", { scheme: "light" }],
	[
		"glass vidro frosted liquid translucent",
		{ base: "liquid", surface: "glass", paper: "mesh", radius: 1.2, controlRadius: "lg" },
	],
	["neon cyberpunk y2k glow brilho", { elevation: "glow", scheme: "dark" }],
	["brutalist brutalism brutalista brutal", { base: "brutalism" }],
	[
		"terminal hacker console crt",
		{ fonts: { body: jetbrains, display: jetbrains, mono: jetbrains } },
	],
	["compact compacto dense denso tight", { density: "compact" }],
	["airy spacious espacoso arejado roomy", { density: "airy" }],
	["sharp square quadrado angular boxy", { radius: 0, controlRadius: "xs" }],
	["round rounded redondo arredondado arredondada curvy", { radius: 1.4, controlRadius: "xl" }],
	["pill pilula capsule", { radius: 1.8, controlRadius: "pill" }],
];
