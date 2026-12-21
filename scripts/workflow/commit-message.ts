/** Conventional Commits v1.0.0 as this repo checks it (scripts/workflow/commit-msg.ts is the hook). */
export const TYPES = [
	"feat",
	"fix",
	"docs",
	"style",
	"refactor",
	"perf",
	"test",
	"build",
	"ci",
	"chore",
	"revert",
];
export const MAX_SUBJECT = 72;

/** Why the first line of a commit message is refused, or `undefined` when it is fine. */
export function refusal(line: string): string | undefined {
	if (/^(Merge |Revert "|fixup! |squash! )/.test(line)) return undefined;
	const m = /^([a-zA-Z]+)(?:\(([^)]*)\))?!?: (\S.*)$/.exec(line);
	if (!m) return "it is not `<type>(<scope>)?: <subject>`";
	const [, type, scope, subject] = m;
	if (!TYPES.includes(type)) return `"${type}" is not a type: use ${TYPES.join(", ")}`;
	if (scope !== undefined && !/^[a-z0-9./-]+$/.test(scope))
		return `the scope "${scope}" may hold only a-z, 0-9, ".", "/" and "-"`;
	if (subject.length > MAX_SUBJECT)
		return `the subject has ${subject.length} characters, ${subject.length - MAX_SUBJECT} over the limit of ${MAX_SUBJECT}: move the detail to the body`;
	return undefined;
}
