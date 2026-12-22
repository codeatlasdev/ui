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

export function craftInPage(): Finding[] {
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
			"save delete add remove edit create cancel submit send search filter settings sign previous hide select choose change changes update help recent today yesterday week month year days latest details password name account address phone customers customer orders order users sales invoices products stock reports members billing payment amount price due monthly weekly active pending paid plan usage storage manage invite revoke continue confirm clear export show notifications overview"
		),
		pt: list(
			"você salvar excluir cancelar voltar sair entrar enviar adicionar remover editar criar buscar pesquisar filtrar limpar confirmar continuar concluir exportar hoje ontem agora semana mês dias senha nome conta endereço telefone próximo próxima próximos anterior página cliente clientes pedido pedidos usuário usuários vendas compras produto produtos estoque fatura faturas relatórios início ajuda atual mudar alterar trocar convidar revogar escolha escolher mostrar ocultar selecionar gasto gastos mensal semanal valor prazo equipe plano cobrança pagamento cartão armazenamento ativos ativas recentes últimos últimas configurações fazer ver detalhes avisos resumo"
		),
	};
	/** Words a name has too ("The Dark Side", "New York"): they count on a control, not on a title. */
	const loose = {
		en: list("the and of with from your you all more new open close next back view"),
		pt: list(
			"não seu sua seus suas uma com sem para por em mais tudo todos todas novo nova abrir fechar"
		),
	};
	/** Too short to blame one text for, enough to tell the language of a whole page. */
	const common = {
		en: list("is are to for in on this"),
		pt: list("de do da dos das que os as é foi no na"),
	};
	const tokensOf = (text: string) => text.toLowerCase().split(/[\s,:;!?()"“”…]+/);
	/** The language a text is in, when its words leave no doubt. */
	const languageOf = (text: string, title: boolean) => {
		const tokens = tokensOf(text);
		const has = (l: "en" | "pt") =>
			tokens.some((t) => words[l].has(t) || (!title && loose[l].has(t)));
		const en = has("en");
		return en === has("pt") ? undefined : en ? "en" : "pt";
	};
	const theirs =
		"tr,li,article,code,pre,blockquote,[role=row],[role=listitem],[role=option],[role=log],[translate=no],[lang]:not(html)";
	const found: { el: Element; text: string; language: "en" | "pt" }[] = [];
	const count = { en: 0, pt: 0 };
	for (const el of document.querySelectorAll(
		"button,label,legend,th,dt,h2,h3,h4,nav a,[role=tab],[role=menuitem],input,textarea,.ca-setting-item__label"
	)) {
		// The bar and the navigation are lists too, and a header cell sits in a row: those are the interface.
		const chrome = el.matches("th,nav a,[role=tab]");
		if (el.closest(chrome ? "code,[translate=no],[lang]:not(html)" : theirs) || !w.__caSeen(el))
			continue;
		const own = [el.textContent, el.getAttribute("aria-label"), el.getAttribute("placeholder")];
		for (const raw of own) {
			const text = raw?.trim().replace(/\s+/g, " ") ?? "";
			// Past a line it is a card that is a button, with content of its own.
			const language = text.length <= 60 && languageOf(text, el.matches("h2,h3,h4"));
			if (!language || found.some((f) => f.text === text)) continue;
			count[language]++;
			found.push({ el, text, language });
		}
	}
	const name = { en: "English", pt: "Portuguese" };
	const most = count.pt > count.en ? "pt" : "en";
	const other = most === "pt" ? "en" : "pt";
	// The labels and the text agree against `lang`: then `lang` is wrong. The text alone may be what people wrote.
	const read = { ...count };
	for (const t of count[most] > count[other] && tag !== most
		? tokensOf(document.body.innerText)
		: [])
		for (const l of ["en", "pt"] as const)
			if (words[l].has(t) || loose[l].has(t) || common[l].has(t)) read[l]++;
	const page = read[most] >= 5 && read[most] >= 3 * read[other] ? most : tag;
	if (page !== "en" && page !== "pt") return [];
	const at = (el: Element, message: string): Finding => {
		const r = el.getBoundingClientRect();
		return {
			detector: "mixed-language",
			severity: "warn",
			message,
			rect: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height },
			selector: el === html ? "html" : w.__caSel(el),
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
