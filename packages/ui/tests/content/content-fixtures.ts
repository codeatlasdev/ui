import type { Block } from "../../src/lib/content/blocks.js";

/** One block of each of the 13 standard types, with accents and a `<script>` in the inline text. */
export function fullDoc(): Block[] {
	return [
		{ id: "b1", type: "heading", level: "2", text: "Instalação **rápida**" },
		{
			id: "b2",
			type: "paragraph",
			text: "Use `bun add` e veja <script>alert(1)</script> como texto, com [link](https://a.test/x).",
		},
		{ id: "b3", type: "list", ordered: true, items: ["Primeiro item", "Segundo _item_"] },
		{
			id: "b4",
			type: "checklist",
			items: [
				{ text: "Desligue o disjuntor", done: true },
				{ text: "Teste a tensão", done: false },
			],
		},
		{
			id: "b5",
			type: "steps",
			items: [
				{ title: "Abra a caixa", body: "Remova os parafusos." },
				{ title: "Conecte o cabo", body: "Encaixe até ouvir o clique." },
			],
		},
		{ id: "b6", type: "callout", tone: "safety", text: "Nunca trabalhe com a energia ligada." },
		{ id: "b7", type: "code", language: "bash", code: "bun add @codeatlasdev/ui\nbun run dev" },
		{
			id: "b8",
			type: "image",
			src: "https://a.test/foto.jpg",
			alt: "Painel aberto",
			caption: "Figura 1: painel",
		},
		{
			id: "b9",
			type: "video",
			src: "https://a.test/v.mp4",
			title: "Montagem completa",
			poster: "",
			caption: "Dois minutos",
		},
		{
			id: "b10",
			type: "table",
			header: ["Peça", "Qtd"],
			rows: [
				["Parafuso", "4"],
				["Cabo", "1"],
			],
		},
		{
			id: "b11",
			type: "faq",
			items: [
				{ question: "Precisa de ferramenta?", answer: "Só uma chave." },
				{ question: "Tem garantia?", answer: "Sim, um ano." },
			],
		},
		{
			id: "b12",
			type: "download-file",
			url: "https://a.test/manual.pdf",
			label: "Manual em PDF",
			description: "2 MB",
		},
		{
			id: "b13",
			type: "product-link",
			url: "https://a.test/loja/kit",
			label: "Kit completo",
			description: "Tudo da guia",
		},
	];
}
