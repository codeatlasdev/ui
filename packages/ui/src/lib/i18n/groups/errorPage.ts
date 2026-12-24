import { defineGroup } from "../catalog.js";

export const errorPage = defineGroup("errorPage", {
	en: {
		defaultMessage: "An unexpected error occurred.",
		fallbackTitle: "Something went wrong",
		404: {
			title: "Page not found",
			hint: "The page you're looking for doesn't exist or was moved.",
		},
		403: { title: "Access denied", hint: "You don't have permission to access this resource." },
		500: {
			title: "Internal server error",
			hint: "Something went wrong on our end. We're looking into it.",
		},
		503: {
			title: "Service unavailable",
			hint: "The server is temporarily unavailable. Try again shortly.",
		},
		errorId: "Error id",
		goBack: "Go back",
		home: "Home",
		retry: "Try again",
		queryTitle: "Couldn't load this",
		queryHint: "Check your connection and try again.",
		noAccessTitle: "No access",
		noAccessHint: "You don't have permission to view this. Ask an owner for access.",
		kinds: {
			unauthorized: { title: "Your session ended", hint: "Sign in again to continue." },
			missing: { title: "Not found", hint: "It may have been removed, or the address is wrong." },
			rejected: "Check the address or the data and try again.",
			server: {
				title: "The server couldn't answer",
				hint: "The error is on our side. Try again shortly.",
			},
			offline: { title: "You're offline", hint: "Reconnect to the internet and try again." },
			network: { title: "Couldn't reach the server", hint: "Check your connection and try again." },
			unknown: "Try again shortly.",
		},
	},
	"pt-BR": {
		defaultMessage: "Ocorreu um erro inesperado.",
		fallbackTitle: "Algo deu errado",
		404: {
			title: "Página não encontrada",
			hint: "A página que você procura não existe ou foi movida.",
		},
		403: { title: "Acesso negado", hint: "Você não tem permissão para acessar este recurso." },
		500: {
			title: "Erro interno do servidor",
			hint: "Algo deu errado do nosso lado. Já estamos verificando.",
		},
		503: {
			title: "Serviço indisponível",
			hint: "O servidor está temporariamente indisponível. Tente novamente em instantes.",
		},
		errorId: "ID do erro",
		goBack: "Voltar",
		home: "Início",
		retry: "Tentar de novo",
		queryTitle: "Não foi possível carregar",
		queryHint: "Verifique sua conexão e tente de novo.",
		noAccessTitle: "Sem acesso",
		noAccessHint: "Você não tem permissão para ver isto. Peça acesso a um responsável.",
		kinds: {
			unauthorized: { title: "Sua sessão terminou", hint: "Entre de novo para continuar." },
			missing: {
				title: "Não encontrado",
				hint: "Pode ter sido removido, ou o endereço está errado.",
			},
			rejected: "Confira o endereço ou os dados e tente de novo.",
			server: {
				title: "O servidor não respondeu",
				hint: "O erro foi do nosso lado. Tente de novo em instantes.",
			},
			offline: { title: "Você está sem internet", hint: "Volte a se conectar e tente de novo." },
			network: {
				title: "Não conseguimos falar com o servidor",
				hint: "Verifique sua conexão e tente de novo.",
			},
			unknown: "Tente de novo em instantes.",
		},
	},
});
