/**
 * `mixed-language` (#2300): a button, label, tab, table header, section title or navigation item in English on a
 * Portuguese screen, or the reverse; and an `<html lang>` that is not the language of the screen.
 *
 * Only the words of the interface are read. What people wrote is not: paragraphs, data rows, lists, a conversation, the
 * page's own title (often the name of a record), code, and anything with a `lang` or `translate="no"` of its own. A
 * text counts when it has a word of one language from a short list and none of the other, so a name or a word both use
 * ("status", "login") says nothing. A page in a third language is left alone.
 *
 * It runs in the page (`page.evaluate` sends only this function's source), so it uses nothing from outside.
 */
import type { Finding } from "../detectors.js";

export function mixedLanguageInPage(): Finding[] {
	const w = window as unknown as {
		__caSel: (e: Element) => string;
		__caSeen: (e: Element) => boolean;
	};
	const html = document.documentElement;
	const tag = html.lang.slice(0, 2).toLowerCase();
	if (tag && tag !== "en" && tag !== "pt") return [];
	const list = (s: string) => new Set(s.split(" "));
	const words = {
		en: list(
			"the and of with from your you save delete add remove edit create new open close cancel submit send search filter settings sign next previous back view hide select choose change update help all more recent today yesterday password name customers orders users sales invoices reports members billing"
		),
		pt: list(
			"não você seu sua seus suas uma com sem para por em mais tudo todos todas salvar excluir cancelar voltar sair entrar enviar adicionar remover editar criar novo abrir fechar buscar pesquisar hoje ontem agora senha nome próximo próxima anterior página cliente clientes pedido pedidos usuário usuários vendas fatura faturas relatórios início ajuda atual mudar alterar convidar revogar escolha mostrar ocultar selecionar gasto prazo equipe configurações"
		),
	};
	/** The language a text is in, when its words leave no doubt. */
	const languageOf = (text: string) => {
		const tokens = text.toLowerCase().split(/[\s,:;!?()"“”…]+/);
		const en = tokens.some((t) => words.en.has(t));
		const pt = tokens.some((t) => words.pt.has(t));
		return en === pt ? undefined : en ? "en" : "pt";
	};
	const theirs =
		"tr,li,article,code,pre,blockquote,[role=row],[role=listitem],[role=option],[role=log],[translate=no],[lang]:not(html)";
	const found: { el: Element; text: string; language: "en" | "pt" }[] = [];
	const count = { en: 0, pt: 0 };
	for (const el of document.querySelectorAll(
		"button,label,legend,th,h2,h3,h4,nav a,[role=tab],[role=menuitem],input,textarea"
	)) {
		// The bar and the navigation are lists too, and a header cell sits in a row: those are the interface.
		const chrome = el.matches("th,nav a,[role=tab]");
		if (el.closest(chrome ? "code,[translate=no],[lang]:not(html)" : theirs) || !w.__caSeen(el))
			continue;
		const own = [el.textContent, el.getAttribute("aria-label"), el.getAttribute("placeholder")];
		for (const raw of own) {
			const text = raw?.trim().replace(/\s+/g, " ") ?? "";
			// Past a line it is a card that is a button, with content of its own.
			const language = text.length <= 60 && languageOf(text);
			if (!language || found.some((f) => f.text === text)) continue;
			count[language]++;
			found.push({ el, text, language });
		}
	}
	const name = { en: "English", pt: "Portuguese" };
	const most = count.pt > count.en ? "pt" : "en";
	const clear = count[most] >= 5 && count[most] >= 3 * count[most === "pt" ? "en" : "pt"];
	const page = clear ? most : tag;
	if (page !== "en" && page !== "pt") return [];
	const at = (el: Element, message: string): Finding => {
		const r = el.getBoundingClientRect();
		return {
			detector: "mixed-language",
			severity: "warn",
			message,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: w.__caSel(el),
		};
	};
	const out = found
		.filter((f) => f.language !== page)
		.map((f) => at(f.el, `"${f.text}" is ${name[f.language]} on a screen in ${name[page]}`));
	if (tag && tag !== page)
		out.unshift(
			at(
				html,
				`<html lang="${html.lang}"> on a screen in ${name[page]}: a screen reader reads it with the wrong voice`
			)
		);
	return out;
}
