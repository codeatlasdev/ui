// commit-msg hook: the first non-comment line must follow Conventional Commits v1.0.0.
import { readFileSync } from "node:fs";
import { refusal } from "./commit-message.ts";

const line =
	readFileSync(process.argv[2] ?? "", "utf8")
		.split("\n")
		.find((l) => l.trim() !== "" && !l.startsWith("#")) ?? "";
const why = refusal(line);
if (why) {
	console.error(
		`commit message refused: ${why}\n  got: "${line}"\n  https://www.conventionalcommits.org/en/v1.0.0/`
	);
	process.exit(1);
}
