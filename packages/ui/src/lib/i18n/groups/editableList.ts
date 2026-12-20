import { defineGroup } from "../catalog.js";

export const editableList = defineGroup("editableList", {
	en: {
		/** Default text of the header's add button. */
		add: "Add",
		/** Name of the search box; `label` is the list's name. */
		search: (label: string) => `Search ${label}`,
		/** "3 of 100" while a search is active. */
		count: (shown: number, total: number) => `${shown} of ${total}`,
		noMatches: "Nothing matches your search.",
		clearSearch: "Clear search",
		empty: "Nothing here yet.",
		/** Name of the ··· menu button of a row. */
		more: (name: string) => `More actions for ${name}`,
		addBelow: "Add below",
		/** Name of the hover button that adds below a row. */
		addBelowNamed: (name: string) => `Add below ${name}`,
		edit: "Edit",
		delete: "Delete",
		/** Title of the side panel or sheet that edits a row. */
		editTitle: (name: string) => `Edit ${name}`,
		deleteTitle: (name: string) => `Delete ${name}?`,
		deleteBody: "This cannot be undone.",
		/** Shown in the delete dialog when `onremove` rejects; the dialog stays open. */
		failed: "Could not delete. Try again.",
		/** Toast after a removal that needs no confirmation. */
		deleted: (name: string) => `${name} deleted`,
		undo: "Undo",
		cancel: "Cancel",
		/** Saves a draft (`draft` + `oncreate`). */
		save: "Save",
		/** Shown in the draft panel when `oncreate` rejects; the panel stays open. */
		saveFailed: "Could not save. Try again.",
	},
	"pt-BR": {
		add: "Adicionar",
		search: (label) => `Buscar em ${label}`,
		count: (shown, total) => `${shown} de ${total}`,
		noMatches: "Nada corresponde à busca.",
		clearSearch: "Limpar busca",
		empty: "Nada por aqui ainda.",
		more: (name) => `Mais ações de ${name}`,
		addBelow: "Adicionar abaixo",
		addBelowNamed: (name) => `Adicionar abaixo de ${name}`,
		edit: "Editar",
		delete: "Excluir",
		editTitle: (name) => `Editar ${name}`,
		deleteTitle: (name) => `Excluir ${name}?`,
		deleteBody: "Isso não pode ser desfeito.",
		failed: "Não foi possível excluir. Tente de novo.",
		deleted: (name) => `${name} excluído`,
		undo: "Desfazer",
		cancel: "Cancelar",
		save: "Salvar",
		saveFailed: "Não foi possível salvar. Tente de novo.",
	},
});
