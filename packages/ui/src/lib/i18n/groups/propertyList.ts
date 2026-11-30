import { defineGroup } from "../catalog.js";

export const propertyList = defineGroup("propertyList", {
	en: {
		/** Invitation shown in an editable row that has no value yet. */
		add: "Add",
		/** Read by screen readers in place of the dash of a read-only row that has no value. */
		noValue: "No value",
	},
	"pt-BR": {
		add: "Adicionar",
		noValue: "Sem valor",
	},
});
