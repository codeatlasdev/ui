// ─── Curated fonts ───────────────────────────────────────────────────────────
// A short, deliberate list (not a 1,500-family dropdown): each family has a role, a safe fallback
// chain. The site serves the families generated themes use; the rest load from Google Fonts. The exported `theme.ts` carries the
// plain stack; an app self-hosts the file (docs: theming > fonts) or loads it its own way.

export type FontRole = "body" | "display" | "mono";

export interface FontFamily {
	/** Stable id, also the share-code value never; the stack is what is stored. */
	id: string;
	/** Family name as CSS knows it. */
	family: string;
	roles: FontRole[];
	/** Fallback chain appended after the family. */
	generic: string;
	/** Google Fonts `family=` query value, absent for system stacks. */
	google?: string;
	/** One-word character shown next to the name. */
	feel: string;
}

const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const SERIF = "ui-serif, Georgia, Cambria, 'Times New Roman', serif";
const MONO = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";

const self = (id: string, family: string, roles: FontRole[], feel: string): FontFamily => ({
	id,
	family,
	roles,
	generic: `"${family} Fallback", ${SANS}`,
	feel,
});

/** A family loaded from Google Fonts when picked. */
const hosted = (
	id: string,
	family: string,
	roles: FontRole[],
	weights: string,
	feel: string,
	generic = SANS
): FontFamily => ({
	id,
	family,
	roles,
	generic,
	google: `${family.replaceAll(" ", "+")}:wght@${weights}`,
	feel,
});

export const FONTS: FontFamily[] = [
	{ id: "system", family: "System UI", roles: ["body", "display"], generic: SANS, feel: "native" },
	hosted("inter", "Inter", ["body", "display"], "400;500;600;700", "neutral"),
	hosted("geist", "Geist", ["body", "display"], "400;500;600;700", "crisp"),
	hosted("dm-sans", "DM Sans", ["body", "display"], "400;500;600;700", "friendly"),
	hosted("plus-jakarta", "Plus Jakarta Sans", ["body", "display"], "400;500;600;700", "modern"),
	hosted("manrope", "Manrope", ["body", "display"], "400;500;600;700", "geometric"),
	{ ...self("nunito", "Nunito", ["body", "display"], "rounded"), generic: `ui-rounded, ${SANS}` },
	self("space-grotesk", "Space Grotesk", ["display"], "techy"),
	hosted("sora", "Sora", ["display"], "500;600;700", "wide"),
	hosted("fraunces", "Fraunces", ["display"], "500;600;700", "soft serif", SERIF),
	hosted("playfair", "Playfair Display", ["display"], "500;600;700", "editorial", SERIF),
	hosted("lora", "Lora", ["body", "display"], "400;500;600;700", "bookish", SERIF),
	hosted("source-serif", "Source Serif 4", ["body", "display"], "400;600;700", "readable", SERIF),
	self("jetbrains-mono", "JetBrains Mono", ["mono", "display"], "code"),
	hosted("fira-code", "Fira Code", ["mono"], "400;500;700", "ligatures", MONO),
	hosted("ibm-plex-mono", "IBM Plex Mono", ["mono", "display"], "400;500;600", "engineered", MONO),
	hosted("space-mono", "Space Mono", ["mono", "display"], "400;700", "retro", MONO),
	// Served by the site (styles/theme-fonts.css, SIL OFL 1.1) with a fallback cut to their measures.
	self("host", "Host Grotesk", ["body", "display"], "warm"),
	self("instrument", "Instrument Sans", ["body", "display"], "precise"),
	self("onest", "Onest", ["body", "display"], "open"),
	self("bricolage", "Bricolage Grotesque", ["display"], "editorial"),
	self("familjen", "Familjen Grotesk", ["body", "display"], "quirky"),
	self("unbounded", "Unbounded", ["display"], "poster"),
	self("big-shoulders", "Big Shoulders", ["display"], "condensed"),
];

/** CSS `font-family` value for a family: the quoted name plus its fallback chain. */
export const stackOf = (f: FontFamily): string =>
	f.id === "system" ? f.generic : `"${f.family}", ${f.generic}`;

export const byRole = (role: FontRole): FontFamily[] => FONTS.filter((f) => f.roles.includes(role));

/** The family a stored stack was made from, or null for a stack the user typed. */
export function familyOf(stack: string | undefined): FontFamily | null {
	if (!stack) return null;
	// By the first family, so a stack stored before a fallback was added is still recognised.
	return (
		FONTS.find((f) => stackOf(f) === stack) ??
		FONTS.find((f) => f.id !== "system" && stack.startsWith(`"${f.family}",`)) ??
		null
	);
}

/** Curated body/display/mono pairings: one click sets all three. */
export interface FontPair {
	id: string;
	label: string;
	body: string;
	display?: string;
	mono: string;
}

export const PAIRS: FontPair[] = [
	{ id: "clean", label: "Clean", body: "inter", mono: "jetbrains-mono" },
	{
		id: "editorial",
		label: "Editorial",
		body: "source-serif",
		display: "playfair",
		mono: "ibm-plex-mono",
	},
	{ id: "soft", label: "Soft", body: "nunito", display: "fraunces", mono: "space-mono" },
	{ id: "tech", label: "Tech", body: "geist", display: "space-grotesk", mono: "fira-code" },
	{ id: "warm", label: "Warm", body: "dm-sans", display: "fraunces", mono: "ibm-plex-mono" },
	{ id: "sharp", label: "Sharp", body: "manrope", display: "sora", mono: "jetbrains-mono" },
];

const loaded = new Set<string>();

/**
 * Load a family from Google Fonts, once, on demand. Resolves when the browser has the face or after
 * a short timeout, so a slow network never blocks the editor; the fallback stack shows meanwhile.
 * Browser only.
 */
export async function loadFont(f: FontFamily | null, timeoutMs = 2500): Promise<void> {
	if (!f?.google || typeof document === "undefined" || loaded.has(f.id)) return;
	loaded.add(f.id);
	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.href = `https://fonts.googleapis.com/css2?family=${f.google}&display=swap`;
	document.head.appendChild(link);
	const timeout = Promise.withResolvers<void>();
	const timer = setTimeout(timeout.resolve, timeoutMs);
	await Promise.race([
		document.fonts.load(`1em "${f.family}"`).catch(() => undefined),
		timeout.promise,
	]);
	clearTimeout(timer);
}
