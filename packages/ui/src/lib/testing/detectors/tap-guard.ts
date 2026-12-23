/**
 * What `focus-after-tap` never presses (#2658): a link, which leaves the page; anything in a form, where a `<button>`
 * with no `type` submits; and what destroys or ends something, by the look the library or the app gives it or by its
 * words. It marks them `data-ca-tap="never"`; the detector takes the mark off with its own.
 *
 * A word list misses some, so the check that uses it is opt-in and lets no request that writes reach the server.
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
export function guardInPage(): void {
	const NEVER =
		"a[href]:not([href^='#'],[href^='javascript:']),[type=submit],form *,[form],[class*=destructive],[class*=danger],[data-variant*=destructive],[data-variant*=danger]";
	const WORDS =
		/\b(delete|remove|erase|destroy|discard|reset|revoke|sign ?out|log ?out|excluir|apagar|remover|deletar|eliminar|descartar|redefinir|revogar|sair|encerrar)\b/i;
	for (const el of document.body.querySelectorAll("button,a,summary,[tabindex],[role]"))
		if (el.matches(NEVER) || WORDS.test(`${el.textContent} ${el.getAttribute("aria-label")}`))
			el.setAttribute("data-ca-tap", "never");
}
