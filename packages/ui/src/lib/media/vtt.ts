/** One caption: seconds from the start of the media. */
export interface Cue {
	start: number;
	end: number;
	text: string;
}

/** A named point of the media. */
export interface Chapter {
	start: number;
	title: string;
}

const TIMING =
	/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})\s+-->\s+(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{3})/;
const ENTITIES: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&nbsp;": " ",
	"&lrm;": "",
	"&rlm;": "",
};

const seconds = (h: string | undefined, m: string, s: string, ms: string) =>
	Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;

/** Cue text as plain text: tags (`<v Ana>`, `<b>`, `<c.x>`, timestamps) go, the five entities WebVTT defines are decoded. */
const plain = (s: string) =>
	s
		.replace(/<[^>]*(>?)/g, (tag, closed) => (closed ? "" : tag))
		.replace(/&(?:amp|lt|gt|nbsp|lrm|rlm);/g, (e) => ENTITIES[e] ?? e);

/**
 * Parses a WebVTT file into cues. Anything that is not WebVTT (no `WEBVTT` header, such as the HTML of a 404)
 * gives no cues; a block that is a comment, a style or has a bad or backwards timing is skipped.
 */
export function parseVtt(text: string): Cue[] {
	const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
	if (!/^WEBVTT(?:[ \t\n]|$)/.test(lines)) return [];
	const cues: Cue[] = [];
	for (const block of lines.split(/\n{2,}/).slice(1)) {
		const rows = block.split("\n");
		const at = rows.findIndex((r) => r.includes("-->"));
		if (at < 0 || at > 1 || /^(NOTE|STYLE|REGION)\b/.test(rows[0] ?? "")) continue;
		const m = TIMING.exec(rows[at] ?? "");
		if (!m) continue;
		const start = seconds(m[1], m[2] ?? "0", m[3] ?? "0", m[4] ?? "0");
		const end = seconds(m[5], m[6] ?? "0", m[7] ?? "0", m[8] ?? "0");
		const body = plain(rows.slice(at + 1).join("\n")).trim();
		if (end > start && body) cues.push({ start, end, text: body });
	}
	return cues;
}

/** The cue showing at `time` (start inclusive, end exclusive). */
export function cueAt(cues: readonly Cue[], time: number): Cue | undefined {
	return cues.find((c) => time >= c.start && time < c.end);
}

/** Chapters by start time. Does not change the input. */
export function sortChapters(chapters: readonly Chapter[]): Chapter[] {
	return [...chapters].sort((a, b) => a.start - b.start);
}

/** Index of the last chapter that began at or before `time` in a sorted list; `-1` before the first one. */
export function chapterAt(chapters: readonly Chapter[], time: number): number {
	let at = -1;
	for (let i = 0; i < chapters.length; i++) if ((chapters[i]?.start ?? Infinity) <= time) at = i;
	return at;
}

/** `m:ss`, or `h:mm:ss` from one hour. */
export function formatTime(value: number): string {
	const n = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
	const h = Math.floor(n / 3600);
	const m = Math.floor((n % 3600) / 60);
	const s = String(n % 60).padStart(2, "0");
	return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
