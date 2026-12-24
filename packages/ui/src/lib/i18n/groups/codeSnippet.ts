import { defineGroup } from "../catalog.js";

export const codeSnippet = defineGroup("codeSnippet", {
	en: {
		copy: "Copy",
		copied: "Copied",
		copyCode: "Copy code",
		copyNamed: (name: string) => `Copy ${name}`,
		failed: "Could not copy",
	},
	"pt-BR": {
		copy: "Copiar",
		copied: "Copiado",
		copyCode: "Copiar código",
		copyNamed: (name) => `Copiar ${name}`,
		failed: "Não foi possível copiar",
	},
});
