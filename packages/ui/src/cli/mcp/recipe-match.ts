import type { ManifestDemo } from "../../../scripts/build-manifest.ts";
/** Which recipe answers a request written in plain words, in English or Portuguese (#2467). Pure: the tests feed it. */
import type { Recipe } from "../../../scripts/recipes.ts";
import { squash } from "../names.ts";

export interface RecipePage {
	id: string;
	title: string;
	/** When to pick it, for the screens that say so. */
	use?: string;
	markdown: string;
}

type ScreenDemo = Pick<ManifestDemo, "title" | "use" | "source"> & { page: string };

const LEAD =
	"Copy it whole into the route file, then change data, copy and theme. Move its text to `src/lib/messages.ts`: `check` reports text left in the page.";

/** The recipes of the docs, then one page per `<Screen kind>` that has a demo. */
export function recipePages(
	recipes: readonly Recipe[],
	demos: readonly ScreenDemo[]
): RecipePage[] {
	const screens = demos
		.filter((d) => d.page === "screen-recipes")
		.flatMap(({ title, use, source }) => {
			const kind = /<Screen\b[\s\S]*?\bkind="([\w-]+)"/.exec(source)?.[1] ?? title;
			return {
				id: `screen-${kind.replace(/\B[A-Z]/g, "-$&").toLowerCase()}`,
				title: `Screen, ${kind}: ${title}`,
				use,
				markdown: `${use}\n\n${LEAD}\n\n\`\`\`svelte\n${source.trim()}\n\`\`\``,
			};
		});
	const guides = recipes.map(({ id, title, markdown }) => ({
		id,
		title,
		// Its first sentence says when to pick it.
		use: markdown.split(/\.\s|\n/, 1)[0],
		markdown,
	}));
	return [...guides, ...screens];
}

/** What a screen holds, by recipe id: it outweighs the name of a part of it ("members table with invite dialog"). */
const SUBJECTS: Record<string, string> = {
	"customers-page": "customer client member clientes membros",
	"registration-page": "up",
	"screen-master-detail": "conversation conversa",
};

/** Other words people ask with, by recipe id. A word belongs to one id, or it stops telling them apart. */
const ALIASES: Record<string, string> = {
	"ai-assistant-chat": "chatbot copilot agent agentic llm agui robo assistente",
	"app-shell": "layout sidebar navigation menu navegacao",
	"auth-pages": "login log signin sign password entrar senha acesso",
	"community-app-shell": "discord server servidor canais",
	"customers-page": "crud add delete select dialog excluir massa selecionar",
	"multi-step-form-with-a-saved-draft": "onboarding assistente etapas passos rascunho",
	"editable-sections": "edit editar ficha cadastro",
	"settings-with-permissions": "permission role permissoes papeis preferences",
	dashboard: "overview metrics kpi chart painel resumo indicadores metricas",
	"form-page": "create fields formulario criar",
	"invite-or-consent-page": "invitation accept oauth convite consentimento aceite",
	"landing-page": "marketing hero pricing vendas",
	"list-page":
		"table rows collection orders users filter filterable bulk search lista tabela pedidos filtros busca",
	"map-page": "location mapa",
	"registration-page": "signup register registrar",
	"screen-board": "kanban pipeline lanes quadro funil",
	"screen-focus": "review approve confirm decision aprovar revisar decisao",
	"screen-master-detail": "inbox messages chat tickets caixa mensagens",
	"screen-record": "detail details profile order history registro detalhe detalhes perfil",
	"screen-wizard": "import",
	"settings-page": "account configuracoes preferencias conta",
	"team-chat-timeline": "slack equipe",
};

/** Words that say "a screen" or "make me" and nothing about which one. */
const FILLER = new Set(
	"a an and app build com como da das de do dos e for i in like make me my need of on or para page pages pagina screen screens tela the to want with".split(
		" "
	)
);

const words = (s: string): string[] =>
	s
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter((w) => w && !FILLER.has(w))
		// One form for "member" and "members".
		.map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));

/**
 * The pages that match `name`, best first: its id or title, else the most whole words in common. `clear` is false
 * when the best is tied, so the caller offers a choice instead of a guess.
 */
export function findRecipes(
	name: string,
	pages: readonly RecipePage[]
): { hits: RecipePage[]; clear: boolean } {
	const asked = [...new Set(words(name))];
	const whole = asked.join(" ");
	const scored = pages
		.map((page) => {
			const own = new Set(words(`${page.id} ${page.title}`));
			const subjects = new Set(words(SUBJECTS[page.id] ?? ""));
			const also = new Set(words(ALIASES[page.id] ?? ""));
			// "list" is the list page, though other titles hold the word too.
			const named =
				[page.id, page.title].some((s) => squash(s) === squash(name)) ||
				(whole !== "" && words(page.title).join(" ") === whole);
			// Its own name says more than a synonym.
			const score = named
				? Number.POSITIVE_INFINITY
				: asked.reduce(
						(sum, w) => sum + (subjects.has(w) ? 3 : own.has(w) ? 2 : also.has(w) ? 1 : 0),
						0
					);
			return { page, score };
		})
		.filter((s) => s.score > 0)
		.sort((a, b) => b.score - a.score);
	return {
		hits: scored.map((s) => s.page),
		clear: scored.length > 0 && scored[0].score !== scored[1]?.score,
	};
}
