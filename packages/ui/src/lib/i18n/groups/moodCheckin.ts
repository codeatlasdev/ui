import { defineGroup } from "../catalog.js";

export const moodCheckin = defineGroup("moodCheckin", {
	en: {
		question: "How are you today?",
		steps: { awful: "Awful", bad: "Bad", okay: "Okay", good: "Good", great: "Great" },
		share: "Share with the team",
		shareNote: "Counted without your name",
		private: "Only you see this",
		shared: "Counted in the team total, without your name",
		failed: "Could not save. Tap again to retry.",
		/** TeamPulse */
		team: "Team today",
		answered: (n: number, total: number) => `${n} of ${total} answered`,
		hidden: (min: number) =>
			`The team view appears from ${min} answers, so nobody can be picked out.`,
		none: "No answers yet",
		alike: "The team answered. No breakdown this time: it would show what each person said.",
		loading: "Loading the team view",
		error: "Could not load the team view",
		retry: "Try again",
		line: (label: string, count: number, percent: number) => `${label}: ${count} (${percent}%)`,
	},
	"pt-BR": {
		question: "Como você está hoje?",
		steps: { awful: "Péssimo", bad: "Mal", okay: "Normal", good: "Bem", great: "Ótimo" },
		share: "Compartilhar com o time",
		shareNote: "Entra na contagem sem o seu nome",
		private: "Só você vê",
		shared: "Entrou no total do time, sem o seu nome",
		failed: "Não foi possível salvar. Toque de novo.",
		team: "O time hoje",
		answered: (n, total) => `${n} de ${total} responderam`,
		hidden: (min) =>
			`A visão do time aparece a partir de ${min} respostas, para ninguém ser identificado.`,
		none: "Ninguém respondeu ainda",
		alike: "O time respondeu. Sem detalhes desta vez: eles mostrariam o que cada pessoa disse.",
		loading: "Carregando a visão do time",
		error: "Não foi possível carregar a visão do time",
		retry: "Tentar de novo",
		line: (label, count, percent) => `${label}: ${count} (${percent}%)`,
	},
});
