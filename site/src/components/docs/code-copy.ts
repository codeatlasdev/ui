import { announce, copyToClipboard } from "@codeatlasdev/ui";

/** Copies the code block under a toolbar (lib/rehype-code-copy.ts) and says how it went. */
export async function copyBlock(button: HTMLElement): Promise<void> {
	const code = button.parentElement?.nextElementSibling?.querySelector("code")?.textContent;
	if (code == null) return;
	const ok = await copyToClipboard(code);
	const said = ok ? "Copied" : "Copy failed";
	button.textContent = said;
	button.setAttribute("aria-label", said);
	announce(said, ok ? "polite" : "assertive");
	clearTimeout(Number(button.dataset.reset));
	button.dataset.reset = String(
		setTimeout(() => {
			button.textContent = "Copy";
			button.setAttribute("aria-label", "Copy code");
		}, 2000)
	);
}

document.addEventListener("click", (event) => {
	const button = (event.target as Element).closest<HTMLElement>(".code-block__copy");
	if (button) void copyBlock(button);
});
