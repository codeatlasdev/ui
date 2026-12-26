// The rules `check` and `audit` gained in 5.3. They report and never fail a run until 6.0, so a minor cannot turn a
// green CI red; `--strict` fails on them now.
export const LATER_RULES: ReadonlySet<string> = new Set([
	"unnamed-control",
	"icon-child",
	"fetch-in-effect",
	"mutate-in-effect",
	"menu-item-goto",
	"nav-route",
	"covered-control",
	"pane-gutter",
	"frame-needless-scroll",
	"frame-phantom-scroll",
	"frame-double-scrollbar",
	"frame-crowded-header",
	"frame-runaway-height",
	"stuck-loading",
	"request-loop",
	"deprecated-component",
	"button-fit",
]);

export const laterNote = (count: number) =>
	`${count} of these come from rules new in 5.3: they do not fail the run until 6.0. --strict fails on them now.`;
