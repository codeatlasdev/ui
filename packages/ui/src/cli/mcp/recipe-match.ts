/** Which recipe answers a request written in plain words, in English or Portuguese (#2467). Pure: the tests feed it. */
import type { Recipe } from "../../../scripts/ai-entry.ts";
import type { ManifestDemo } from "../../../scripts/build-manifest.ts";
import { squash } from "./input.ts";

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
	return [...recipes.map(({ id, title, markdown }) => ({ id, title, markdown })), ...screens];
}

/** Other words people ask with, by recipe id. A word belongs to one id, or it stops telling them apart. */
const ALIASES: Record<string, string> = {
	"app-shell": "layout sidebar navigation menu navegacao",
	"auth-pages": "login signin signup password entrar senha acesso",
	dashboard: "overview metrics kpi painel resumo indicadores metricas",
	"form-page": "create fields formulario cadastro criar",
	"invite-or-consent-page": "convite consentimento aceite",
	"landing-page": "marketing hero pricing vendas",
	"list-page":
		"table rows collection orders filter filters filterable bulk search lista tabela pedidos filtros busca",
	"map-page": "location mapa",
	"screen-board": "kanban pipeline lanes quadro funil",
	"screen-focus": "review approve confirm decision aprovar revisar decisao",
	"screen-master-detail": "inbox messages tickets caixa mensagens",
	"screen-record":
		"detail details profile order edit history registro detalhe detalhes ficha perfil editar",
	"screen-wizard": "multi step steps onboarding import draft assistente etapas passos rascunho",
	"settings-page": "preferences account configuracoes preferencias conta",
};

/** Words that say "a screen" and nothing about which one. */
const FILLER = new Set(
	"a an and com da das de do dos e for in of or para page pages pagina screen screens tela the to with".split(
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
		.filter((w) => w && !FILLER.has(w));

/** The pages that match `name`, best first: its id or title, else the most whole words in common. */
export function findRecipes(name: string, pages: readonly RecipePage[]): RecipePage[] {
	const exact = pages.find((p) => [p.id, p.title].some((s) => squash(s) === squash(name)));
	const asked = words(name);
	const scored = pages.map((page) => {
		const own = new Set(words(`${page.id} ${page.title}`));
		const also = new Set(ALIASES[page.id]?.split(" "));
		// Its own name says more than a synonym.
		const score = asked.reduce((sum, w) => sum + (own.has(w) ? 2 : also.has(w) ? 1 : 0), 0);
		return { page, score: page === exact ? Number.POSITIVE_INFINITY : score };
	});
	return scored
		.filter((s) => s.score > 0)
		.sort((a, b) => b.score - a.score)
		.map((s) => s.page);
}
