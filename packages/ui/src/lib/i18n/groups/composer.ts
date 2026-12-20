import { defineGroup } from "../catalog.js";

export const composer = defineGroup("composer", {
	en: {
		/** Accessible name of the field. */
		message: "Message",
		placeholder: "Message",
		send: "Send",
		/** The send button of a note composer (`tone="note"`). */
		saveNote: "Save note",
		/** The send button while there is nothing to send. */
		sendEmpty: "Write a message to send",
		stop: "Stop response",
		attach: "Attach files",
		removeAttachment: (name: string) => `Remove ${name}`,
		attachments: "Attachments",
		attachmentsAdded: (n: number) => `${n} ${n === 1 ? "attachment" : "attachments"} added`,
		rejected: {
			type: (name: string) => `${name}: file type not allowed`,
			size: (name: string, max: string) => `${name}: larger than ${max}`,
			count: (name: string, max: number) => `${name}: at most ${max} files`,
		},
		uploading: (pct: number) => `Uploading, ${pct}%`,
		failed: "Upload failed",
		replyingTo: (name: string) => `Replying to ${name}`,
		cancelReply: "Cancel reply",
		charsLeft: (n: number) => `${n} ${n === 1 ? "character" : "characters"} left`,
		suggestions: "Suggestions",
		suggestionsFound: (n: number) => `${n} ${n === 1 ? "suggestion" : "suggestions"}`,
		noSuggestions: "No suggestions",
		/** TypingIndicator. */
		typing: {
			one: (a: string) => `${a} is typing…`,
			two: (a: string, b: string) => `${a} and ${b} are typing…`,
			three: (a: string, b: string, c: string) => `${a}, ${b} and ${c} are typing…`,
			many: (a: string, b: string, n: number) => `${a}, ${b} and ${n} others are typing…`,
			someone: "Typing…",
			thinking: "Thinking…",
		},
	},
	"pt-BR": {
		message: "Mensagem",
		placeholder: "Mensagem",
		send: "Enviar",
		saveNote: "Salvar nota",
		sendEmpty: "Escreva uma mensagem para enviar",
		stop: "Parar resposta",
		attach: "Anexar arquivos",
		removeAttachment: (name: string) => `Remover ${name}`,
		attachments: "Anexos",
		attachmentsAdded: (n: number) => `${n} ${n === 1 ? "anexo adicionado" : "anexos adicionados"}`,
		rejected: {
			type: (name: string) => `${name}: tipo de arquivo não permitido`,
			size: (name: string, max: string) => `${name}: maior que ${max}`,
			count: (name: string, max: number) => `${name}: no máximo ${max} arquivos`,
		},
		uploading: (pct: number) => `Enviando, ${pct}%`,
		failed: "Falha no envio",
		replyingTo: (name: string) => `Respondendo a ${name}`,
		cancelReply: "Cancelar resposta",
		charsLeft: (n: number) => `${n} ${n === 1 ? "caractere restante" : "caracteres restantes"}`,
		suggestions: "Sugestões",
		suggestionsFound: (n: number) => `${n} ${n === 1 ? "sugestão" : "sugestões"}`,
		noSuggestions: "Sem sugestões",
		typing: {
			one: (a: string) => `${a} está digitando…`,
			two: (a: string, b: string) => `${a} e ${b} estão digitando…`,
			three: (a: string, b: string, c: string) => `${a}, ${b} e ${c} estão digitando…`,
			many: (a: string, b: string, n: number) => `${a}, ${b} e mais ${n} estão digitando…`,
			someone: "Digitando…",
			thinking: "Pensando…",
		},
	},
});
