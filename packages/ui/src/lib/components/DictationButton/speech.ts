// ─── The platform's speech recognition (not in TypeScript's DOM library) ───────────────────────────
export interface Recognition {
	lang: string;
	continuous: boolean;
	interimResults: boolean;
	start(): void;
	abort(): void;
	onresult:
		| ((e: {
				resultIndex: number;
				results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
		  }) => void)
		| null;
	onerror: ((e: { error: string }) => void) | null;
	onend: (() => void) | null;
}

/** The constructor, prefixed in Chrome and Safari; `undefined` where the browser has none. */
export function speechRecognition(): (new () => Recognition) | undefined {
	const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
	return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** `text` with the spoken `phrase` after it, one space between. */
export function appendSpeech(text: string, phrase: string): string {
	const said = phrase.trim();
	if (!said) return text;
	return !text || /\s$/.test(text) ? text + said : `${text} ${said}`;
}
