import { defineGroup } from "../catalog.js";

export const editableSection = defineGroup("editableSection", {
	en: {
		/** Visible text of the button that starts editing. */
		edit: "Edit",
		/** Name of that button; `title` is the section's title. */
		editNamed: (title: string) => `Edit ${title}`,
		/** Visible text of the button when nothing is filled in yet. */
		fillIn: "Fill in",
		fillInNamed: (title: string) => `Fill in ${title}`,
		nothingFilled: "Nothing filled in yet",
		/** Mode label shown while the section is a form. */
		editing: "Editing",
		save: "Save",
		cancel: "Cancel",
		saved: "Saved",
		/** Error text when `onsave` refuses or throws; the draft is kept. */
		failed: "Could not save. Your changes are still here.",
		/** Title of the dialog that asks before leaving with unsaved changes. */
		discardTitle: "Discard unsaved changes?",
		discardBody: "What you changed has not been saved.",
		keepEditing: "Keep editing",
		discard: "Discard",
	},
	"pt-BR": {
		edit: "Editar",
		editNamed: (title) => `Editar ${title}`,
		fillIn: "Preencher",
		fillInNamed: (title) => `Preencher ${title}`,
		nothingFilled: "Nada preenchido ainda",
		editing: "Editando",
		save: "Salvar",
		cancel: "Cancelar",
		saved: "Salvo",
		failed: "Não foi possível salvar. Suas alterações continuam aqui.",
		discardTitle: "Descartar alterações?",
		discardBody: "O que você mudou não foi salvo.",
		keepEditing: "Continuar editando",
		discard: "Descartar",
	},
});
