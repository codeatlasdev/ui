import { defineGroup } from "../catalog.js";

// CheckoutSteps (#1144).
export const checkoutSteps = defineGroup("checkoutSteps", {
	en: {
		edit: (title: string) => `Edit ${title}`,
		editLabel: "Edit",
		done: "Completed",
	},
	"pt-BR": {
		edit: (title) => `Editar ${title}`,
		editLabel: "Editar",
		done: "Concluído",
	},
});
