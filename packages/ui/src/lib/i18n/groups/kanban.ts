import { defineGroup } from "../catalog.js";

export const kanban = defineGroup("kanban", {
	en: {
		/** Accessible name of the board region when the app gives no `label`. */
		board: "Board",
		/** Name of a column list: "New, 12 cards". */
		/** `text` is `count` written in the app's locale, as in every count below. */
		column: (label: string, count: number, text: string = String(count)) =>
			`${label}, ${text} ${count === 1 ? "card" : "cards"}`,
		/** Button that opens a card's "Move to…" menu; `card` is the card's name. */
		moveTo: (card: string) => `Move ${card} to…`,
		/** Drag handle of a card; `card` is the card's name. */
		grip: (card: string) => `Move ${card}`,
		/** Heading of the "Move to…" menu. */
		moveToLabel: "Move to…",
		/** Message after a menu move, spoken through the live region. */
		moved: (card: string, column: string) => `${card} moved to ${column}.`,
		/** Fallback button at the end of a column that has more cards. */
		loadMore: (remaining: number, text: string = String(remaining)) => `Load more (${text})`,
		loadingMore: "Loading more cards",
		/** Name of the desktop overview strip. */
		columns: "Columns",
		/** Name of the mobile column strip. */
		stages: "Stages",
		/** "+N" button beside the mobile strip that lists the hidden stages. */
		moreStages: (count: number, text: string = String(count)) =>
			`${text} more ${count === 1 ? "stage" : "stages"}`,
		/** Desktop board: scroll buttons at the edge with hidden stages. */
		previousStages: "Previous stages",
		nextStages: "Next stages",
		/** Text shown in an empty column. */
		empty: "No cards",
		/** Name of a collapsed column strip: "Won, 0 cards, collapsed". */
		collapsedColumn: (label: string, count: number, text: string = String(count)) =>
			`${label}, ${text} ${count === 1 ? "card" : "cards"}, collapsed`,
		/** Shown in a strip, and in an empty column, only while a card is being dragged. */
		dropIn: (label: string) => `Drop in ${label}`,
		collapsedNow: (label: string) => `${label} collapsed.`,
		expandedNow: (label: string) => `${label} expanded.`,
		/** The column's "…" menu. */
		columnActions: (label: string) => `${label} actions`,
		collapse: "Collapse",
		expand: "Expand",
		collapseAll: "Collapse all",
		expandAll: "Expand all",
		/** The "+" button of a column header. */
		addTo: (label: string) => `Add to ${label}`,
		/** Panel that lists the empty columns left off the board (`emptyColumns="hide"`). */
		hiddenColumns: "Hidden columns",
		showColumn: (label: string, count: number, text: string = String(count)) =>
			`Show ${label}, ${text} ${count === 1 ? "card" : "cards"}`,
		/** Multi-select: the count in the action bar and the live region. */
		selected: (count: number, text: string = String(count)) => `${text} selected`,
		clearSelection: "Clear selection",
		/** Read after the name of a selected card. */
		selectedCard: "Selected",
		/** Touch checkbox of a card; `card` is the card's name. */
		select: (card: string) => `Select ${card}`,
		/** Name of the peek dialog of a card. */
		peek: (card: string) => `Preview of ${card}`,
		movedTop: (card: string) => `${card} moved to the top.`,
		movedBottom: (card: string) => `${card} moved to the bottom.`,
		/** Moving several cards through the menu or a drop. */
		movedMany: (count: number, column: string, text: string = String(count)) =>
			`${text} cards moved to ${column}.`,
		/** Name of a cell of a board with rows: "New · Ana, 3 cards". */
		cell: (column: string, row: string, count: number, text: string = String(count)) =>
			`${column} · ${row}, ${text} ${count === 1 ? "card" : "cards"}`,
		/** Name of a row head: "Ana, 5 cards, collapsed". */
		row: (label: string, count: number, collapsed: boolean, text: string = String(count)) =>
			`${label}, ${text} ${count === 1 ? "card" : "cards"}${collapsed ? ", collapsed" : ""}`,
		collapseAllRows: "Collapse all rows",
		expandAllRows: "Expand all rows",
		/** Name of the rows table of the desktop board. */
		rows: "Board rows",
		/** Column limit: "3 of 2 cards, over the limit". */
		limit: (
			count: number,
			limit: number,
			text: string = String(count),
			max: string = String(limit)
		) => `${text} of ${max} cards`,
		overLimit: (
			count: number,
			limit: number,
			text: string = String(count),
			max: string = String(limit)
		) => `${text} of ${max} cards, over the limit`,
	},
	"pt-BR": {
		board: "Quadro",
		column: (label, count, text = String(count)) =>
			`${label}, ${text} ${count === 1 ? "cartão" : "cartões"}`,
		moveTo: (card) => `Mover ${card} para…`,
		grip: (card) => `Mover ${card}`,
		moveToLabel: "Mover para…",
		moved: (card, column) => `${card} movido para ${column}.`,
		loadMore: (remaining, text = String(remaining)) => `Carregar mais (${text})`,
		loadingMore: "Carregando mais cartões",
		columns: "Colunas",
		stages: "Etapas",
		moreStages: (count, text = String(count)) => `Mais ${text} ${count === 1 ? "etapa" : "etapas"}`,
		previousStages: "Etapas anteriores",
		nextStages: "Próximas etapas",
		empty: "Sem cartões",
		collapsedColumn: (label, count, text = String(count)) =>
			`${label}, ${text} ${count === 1 ? "cartão" : "cartões"}, recolhida`,
		dropIn: (label) => `Soltar em ${label}`,
		collapsedNow: (label) => `${label} recolhida.`,
		expandedNow: (label) => `${label} expandida.`,
		columnActions: (label) => `Ações de ${label}`,
		collapse: "Recolher",
		expand: "Expandir",
		collapseAll: "Recolher todas",
		expandAll: "Expandir todas",
		addTo: (label) => `Adicionar em ${label}`,
		hiddenColumns: "Colunas ocultas",
		showColumn: (label, count, text = String(count)) =>
			`Mostrar ${label}, ${text} ${count === 1 ? "cartão" : "cartões"}`,
		selected: (count, text = String(count)) =>
			`${text} ${count === 1 ? "selecionado" : "selecionados"}`,
		clearSelection: "Limpar seleção",
		selectedCard: "Selecionado",
		select: (card) => `Selecionar ${card}`,
		peek: (card) => `Prévia de ${card}`,
		movedTop: (card) => `${card} movido para o topo.`,
		movedBottom: (card) => `${card} movido para o fim.`,
		movedMany: (count, column, text = String(count)) => `${text} cartões movidos para ${column}.`,
		cell: (column, row, count, text = String(count)) =>
			`${column} · ${row}, ${text} ${count === 1 ? "cartão" : "cartões"}`,
		row: (label, count, collapsed, text = String(count)) =>
			`${label}, ${text} ${count === 1 ? "cartão" : "cartões"}${collapsed ? ", recolhida" : ""}`,
		collapseAllRows: "Recolher todas as raias",
		expandAllRows: "Expandir todas as raias",
		rows: "Raias do quadro",
		limit: (count, limit, text = String(count), max = String(limit)) =>
			`${text} de ${max} ${limit === 1 ? "cartão" : "cartões"}`,
		overLimit: (count, limit, text = String(count), max = String(limit)) =>
			`${text} de ${max} ${limit === 1 ? "cartão" : "cartões"}, acima do limite`,
	},
});
