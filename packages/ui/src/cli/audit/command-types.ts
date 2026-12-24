import type { PartsData } from "../../lib/testing/parts.ts";
import type { AuditOptions } from "./engine.ts";

export interface AuditArgs {
	url?: string;
	routes?: string[];
	/** `--all`: every static route of the app in `cwd` (#2611). */
	all?: boolean;
	viewports?: string;
	schemes?: string;
	browser?: string;
	format?: string;
	baseline?: string;
	out?: string;
	timeout?: string;
	json?: boolean;
	sarif?: boolean;
	/** Press a few buttons to check that focus stays on them. */
	tap?: boolean;
	/** A Playwright storage state file to start every page with. */
	storageState?: string;
	/** `Name: value` lines, one per `--header`. */
	headers?: string[];
	/** A module whose default export signs in once: `async (page, { url }) => {}`. */
	login?: string;
	setup?: string;
	/** `--cdp`: a running browser; `--chrome`: the executable to start (#2216). */
	cdp?: string;
	chrome?: string;
	/** Runtime findings whose message contains one of these are not reported, one per `--runtime-allow`. */
	runtimeAllow?: string[];
	/** `--detectors a,b`: opt-in detectors to run as well (#2122). */
	detectors?: string;
	/** `--strict`: the rules new in 5.3 fail the run too (`later-rules.ts`). */
	strict?: boolean;
}

export interface AuditCommandIO {
	version: string;
	parts?: PartsData;
	cwd?: string;
	/** Replaces the Playwright launch (tests). */
	launch?: AuditOptions["launch"];
	stdout?: (text: string) => void;
	stderr?: (text: string) => void;
}
