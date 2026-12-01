import { defineGroup } from "../catalog.js";

export const fileUpload = defineGroup("fileUpload", {
	en: {
		label: "Drop files here or click to browse",
		remove: (name: string) => `Remove ${name}`,
		tooLarge: (name: string, maxMb: string) => `${name}: larger than ${maxMb} MB`,
		wrongType: (name: string) => `${name}: this file type is not accepted`,
		tooMany: (name: string, max: number) =>
			`${name}: not added, the limit is ${max} ${max === 1 ? "file" : "files"}`,
		tray: "Attachments",
		altLabel: (name: string) => `Description of ${name}`,
		altPlaceholder: "Describe the image",
		altMissing: "Describe every image to continue",
		uploading: "Uploading…",
		uploaded: "Uploaded",
		failed: "Upload failed",
		progress: (name: string) => `Upload of ${name}`,
		dismiss: (name: string) => `Dismiss ${name}`,
	},
	"pt-BR": {
		label: "Solte arquivos aqui ou clique para procurar",
		remove: (name) => `Remover ${name}`,
		tooLarge: (name, maxMb) => `${name}: maior que ${maxMb} MB`,
		wrongType: (name) => `${name}: este tipo de arquivo não é aceito`,
		tooMany: (name, max) =>
			`${name}: não adicionado, o limite é ${max} ${max === 1 ? "arquivo" : "arquivos"}`,
		tray: "Anexos",
		altLabel: (name) => `Descrição de ${name}`,
		altPlaceholder: "Descreva a imagem",
		altMissing: "Descreva todas as imagens para continuar",
		uploading: "Enviando…",
		uploaded: "Enviado",
		failed: "Falha no envio",
		progress: (name) => `Envio de ${name}`,
		dismiss: (name) => `Dispensar ${name}`,
	},
});
