import { defineGroup } from "../catalog.js";

export const toast = defineGroup("toast", {
	en: {
		region: "Notifications",
		regionAt: (position: string) => `Notifications, ${position.replace("-", " ")}`,
		dismiss: "Dismiss",
		kind: { success: "Success", error: "Error", warning: "Warning", info: "Information" },
		repeated: (n: number) => `Repeated ${n} times`,
	},
	"pt-BR": {
		region: "Notificações",
		regionAt: (position) =>
			`Notificações, ${
				{
					"top-left": "canto superior esquerdo",
					"top-center": "topo centralizado",
					"top-right": "canto superior direito",
					"bottom-left": "canto inferior esquerdo",
					"bottom-center": "base centralizada",
					"bottom-right": "canto inferior direito",
				}[position] ?? position
			}`,
		dismiss: "Dispensar",
		kind: { success: "Sucesso", error: "Erro", warning: "Aviso", info: "Informação" },
		repeated: (n: number) => `Repetida ${n} vezes`,
	},
});
