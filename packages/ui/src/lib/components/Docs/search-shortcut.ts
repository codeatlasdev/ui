/** The key hint of the docs search. The server cannot know the machine, so it prints the default. */
export const searchShortcut = (): string =>
	typeof window !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
		? "\u2318K"
		: "Ctrl K";

/**
 * Inline script tag placed right after the search button in the server markup: the hint is right before
 * the first paint instead of changing on hydration. Its function is self-contained (printed as text).
 */
function writeShortcut(button: Element): void {
	const hint = button.querySelector("[data-ca-shortcut]");
	if (hint && /Mac|iPhone|iPad/.test(navigator.platform)) hint.textContent = "\u2318K";
}

export const shortcutScript = (): string =>
	`<script>(${writeShortcut})(document.currentScript.previousElementSibling)</script>`;
