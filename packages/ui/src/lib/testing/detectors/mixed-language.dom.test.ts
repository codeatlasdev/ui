import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { detectCraft } from "./craft.ts";

const real = Element.prototype.getBoundingClientRect;
beforeEach(() => {
	Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 60, 24);
});
afterEach(() => {
	Element.prototype.getBoundingClientRect = real;
	document.documentElement.removeAttribute("lang");
	document.body.replaceChildren();
});

const run = async (lang: string, content: string) => {
	document.documentElement.lang = lang;
	document.body.innerHTML = `<main>${content}</main>`;
	return (await detectCraft(window, { only: ["mixed-language"] })).map((f) => f.message);
};
const PT = `<nav><ul><li><a href="#a">Início</a></li><li><a href="#b">Pedidos</a></li></ul></nav>
	<h1>Pedidos</h1><h2>Vendas de hoje</h2><button>Novo pedido</button><button>Cancelar</button>
	<label>Senha</label><table><thead><tr><th>Cliente</th></tr></thead></table>`;
const EN = `<nav><ul><li><a href="#a">Settings</a></li><li><a href="#b">Orders</a></li></ul></nav>
	<h1>Orders</h1><h2>Sales of the week</h2><button>New order</button><button>Cancel</button>
	<label>Password</label><table><thead><tr><th>Customers</th></tr></thead></table>`;

describe("mixed-language (#2300)", () => {
	it("names each control and title left in the other language", async () => {
		const found = await run(
			"pt-BR",
			`${PT}<button>Save changes</button><h2>Recent orders</h2><button aria-label="Next page"></button>
			<input placeholder="Search orders" />`
		);
		expect(found.map((m) => /"(.+?)"/.exec(m)?.[1])).toEqual([
			"Save changes",
			"Recent orders",
			"Next page",
			"Search orders",
		]);
		expect(await run("en", `${EN}<button>Convidar membro</button>`)).toEqual([
			'"Convidar membro" is Portuguese on a screen in English',
		]);
	});

	it("reports an html lang that is not the language of the screen", async () => {
		expect(await run("en", PT)).toEqual([
			'<html lang="en"> on a screen in Portuguese: a screen reader reads it with the wrong voice',
		]);
	});

	it("reads the label of a number and of a setting", async () => {
		const found = await run(
			"en",
			`${EN}<dl><dt>Gasto mensal</dt></dl><label><span class="ca-setting-item__label">Avisos de fatura</span>
			<span>${"Texto longo que explica o aviso. ".repeat(3)}</span></label>`
		);
		expect(found).toEqual([
			'"Gasto mensal" is Portuguese on a screen in English',
			'"Avisos de fatura" is Portuguese on a screen in English',
		]);
	});

	it("blames lang, not the labels, when the text of the screen settles it", async () => {
		const found = await run(
			"en",
			`<h1>Conta</h1><button>Conta</button><label>Nome</label><p>O nome que aparece nas faturas e nos avisos da equipe.</p>
			<p>Não mostramos seu telefone para os clientes.</p><button>Save changes</button>`
		);
		expect(found.map((m) => m.split(" on ")[0])).toEqual([
			'<html lang="en">',
			'"Save changes" is English',
		]);
	});

	it("keeps lang when only what people wrote is in another language", async () => {
		const mail =
			"<p>Could you send the invoices to your new address today? This is for the orders.</p>";
		expect(await run("pt-BR", PT + mail.repeat(8))).toEqual([]);
	});

	it("trusts lang when the screen is half and half", async () => {
		const found = await run("en", `${PT}${EN}`);
		expect(found).toContain('"Novo pedido" is Portuguese on a screen in English');
		expect(found.some((m) => m.startsWith("<html"))).toBe(false);
	});

	it("passes a screen in one language, in both", async () => {
		expect(await run("pt-BR", PT)).toEqual([]);
		expect(await run("en-US", EN)).toEqual([]);
	});

	it("leaves alone what people wrote, names, marked text and other languages", async () => {
		for (const own of [
			`<ul><li><button>Back to Black, the album</button></li></ul>`,
			`<table><tbody><tr><td><button>All of you</button></td></tr></tbody></table>`,
			`<p>Could you send the invoices with your new address today?</p>`,
			`<div role="log"><button>See you next week</button></div>`,
			`<button lang="en">Sign in with your password</button>`,
			`<code><button>delete all</button></code>`,
			`<button>English</button>`,
			`<button>Exportar CSV</button>`,
			`<h1>The Dark Side of the Moon</h1>`,
			`<h3>The Dark Side of the Moon</h3><h3>New York</h3>`,
			`<button aria-label="Excluir Back to Black">x</button>`,
		])
			expect(await run("pt-BR", PT + own), own).toEqual([]);
		expect(await run("en", `${EN}<button>Maria da Conceição dos Santos</button>`)).toEqual([]);
		expect(await run("es", `${EN}<button>Buscar</button><button>Cancelar</button>`)).toEqual([]);
	});
});
