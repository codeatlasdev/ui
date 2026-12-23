import { defineGroup } from "../catalog.js";

const changes = (n: number, one: string, other: string) => `${n} ${n === 1 ? one : other}`;

export const offline = defineGroup("offline", {
	en: {
		updateTitle: "A new version is available",
		updateBody: "Reload to get the latest changes.",
		reload: "Reload",
		requiredTitle: "Update required",
		requiredBody: "This version no longer works with the server. Reload to keep going.",
		reloadAnyway: "Reload anyway",
		notNow: "Not now",
		unsaved: "You have unsaved changes. Reloading will lose them.",
		offline: "You are offline",
		offlineQueued: (n: number) =>
			`You are offline. ${changes(n, "change", "changes")} will be sent when you are back.`,
		reconnecting: "Reconnecting…",
		syncing: (n: number) => `Syncing ${changes(n, "change", "changes")}…`,
		sending: "Sending…",
		notSent: "Not sent.",
		retry: "Try again",
		discard: "Discard",
		pushTitle: "Turn on notifications",
		pushBody: "Get an alert when something needs you, even with the app closed.",
		pushTurnOn: "Turn on",
		pushTurningOn: "Turning on…",
		pushOn: "Notifications are on",
		pushTurnOff: "Turn off",
		pushBlocked: "Notifications are blocked",
		pushBlockedHow:
			"Click the lock icon next to the address bar, set Notifications to Allow, then come back here.",
		pushBlockedHowIos:
			"Open Settings, then Notifications, choose this app and allow notifications, then come back here.",
		pushError: "Could not turn on notifications",
	},
	"pt-BR": {
		updateTitle: "Há uma nova versão",
		updateBody: "Recarregue para ver as últimas mudanças.",
		reload: "Recarregar",
		requiredTitle: "Atualização necessária",
		requiredBody: "Esta versão não funciona mais com o servidor. Recarregue para continuar.",
		reloadAnyway: "Recarregar mesmo assim",
		notNow: "Agora não",
		unsaved: "Você tem alterações não salvas. Recarregar vai perdê-las.",
		offline: "Você está sem conexão",
		offlineQueued: (n: number) =>
			`Você está sem conexão. ${changes(n, "alteração será enviada", "alterações serão enviadas")} quando voltar.`,
		reconnecting: "Reconectando…",
		syncing: (n: number) => `Sincronizando ${changes(n, "alteração", "alterações")}…`,
		sending: "Enviando…",
		notSent: "Não enviado.",
		retry: "Tentar de novo",
		discard: "Descartar",
		pushTitle: "Ative as notificações",
		pushBody: "Receba um aviso quando algo precisar de você, mesmo com o app fechado.",
		pushTurnOn: "Ativar",
		pushTurningOn: "Ativando…",
		pushOn: "As notificações estão ativas",
		pushTurnOff: "Desativar",
		pushBlocked: "As notificações estão bloqueadas",
		pushBlockedHow:
			"Clique no cadeado ao lado do endereço, mude Notificações para Permitir e volte aqui.",
		pushBlockedHowIos:
			"Abra Ajustes, depois Notificações, escolha este app e permita as notificações. Depois volte aqui.",
		pushError: "Não foi possível ativar as notificações",
	},
});
