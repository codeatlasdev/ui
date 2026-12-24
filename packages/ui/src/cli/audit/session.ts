// ─── The audit behind a login: the session every browser context of a run opens with ────────────────────────

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { AuditBrowserPage } from "./browser.ts";
import type { AuditOptions } from "./engine.ts";
import { onlyForOrigin } from "./scoped-headers.ts";
import { AuditSetupError } from "./types.ts";

/** A Playwright storage state: a file path, or the object `context.storageState()` returns. */
export type StorageState = string | { cookies: unknown[]; origins: unknown[] };

/**
 * Signs in once, in a context of its own, before any route: `page.goto(url + "/login")`, fill, submit, wait. The
 * session it leaves (cookies, local storage) is the one every visit reuses.
 */
export type AuditLogin = (page: AuditBrowserPage, info: { url: string }) => Promise<void>;

export interface AuditSession {
	/** A storage state to start every context with (`--storage-state auth.json`). */
	storageState?: StorageState;
	/** Extra headers on every request (`--header "X-Forwarded-For: 10.0.0.1"`). */
	headers?: Record<string, string>;
	/** Runs once before the routes; its session replaces `storageState`. */
	login?: AuditLogin;
}

/** What every context of a run is opened with, on top of its viewport and scheme. */
export interface SessionContext {
	storageState?: StorageState;
}

interface LoginContext {
	newPage(): Promise<AuditBrowserPage>;
	storageState(): Promise<{ cookies: unknown[]; origins: unknown[] }>;
	close(): Promise<void>;
}

/** `["Name: value", …]` as a header map; the value keeps any colon after the first. */
export function parseHeaders(list: readonly string[]): Record<string, string> {
	const headers: Record<string, string> = {};
	for (const line of list) {
		const i = line.indexOf(":");
		const name = line.slice(0, i).trim();
		if (i < 1 || !name) throw new AuditSetupError(`--header must be "Name: value", got "${line}"`);
		headers[name] = line.slice(i + 1).trim();
	}
	return headers;
}

/** The default export of a login module (`--login ./audit-login.ts`), resolved against `cwd`. */
export async function loadLogin(file: string, cwd: string): Promise<AuditLogin> {
	const mod = (await import(pathToFileURL(resolve(cwd, file)).href)) as { default?: unknown };
	if (typeof mod.default !== "function")
		throw new AuditSetupError(
			`--login ${file} must export a default async function (page, { url }) that signs in`
		);
	return mod.default as AuditLogin;
}

/** A `--setup` module: `init(page)` before every load, `states` to audit besides each route (`AuditSetup`). */
export async function loadSetup(
	file: string,
	cwd: string
): Promise<Pick<AuditOptions, "init" | "states">> {
	const mod = (await import(pathToFileURL(resolve(cwd, file)).href)) as Record<string, unknown>;
	const { init, states } = mod as { init?: unknown; states?: unknown };
	const wrong = (what: string) => new AuditSetupError(`--setup ${file}: ${what}`);
	if (init !== undefined && typeof init !== "function")
		throw wrong("`init` is an async function (page)");
	if (
		states !== undefined &&
		!(
			Array.isArray(states) &&
			states.every((s) => typeof s?.name === "string" && typeof s.setup === "function")
		)
	)
		throw wrong("`states` is a list of { name, setup(page) }");
	if (init === undefined && states === undefined) throw wrong("export `init`, `states` or both");
	return { init, states } as Pick<AuditOptions, "init" | "states">;
}

/** What the CLI flags and the `audit_screen` inputs give: file paths resolved against `cwd`, headers as a map. */
export interface SessionInput {
	storageState?: string;
	headers?: Record<string, string>;
	login?: string;
}

/** The session of a run from its inputs; `undefined` when none was given. */
export async function resolveSession(
	input: SessionInput,
	cwd: string
): Promise<AuditSession | undefined> {
	const { storageState, headers, login } = input;
	if (!storageState && !headers && !login) return undefined;
	if (storageState && !existsSync(resolve(cwd, storageState)))
		throw new AuditSetupError(
			`--storage-state ${storageState} does not exist: save one with Playwright's context.storageState({ path }), or pass --login`
		);
	return {
		...(storageState ? { storageState: resolve(cwd, storageState) } : {}),
		...(headers && Object.keys(headers).length ? { headers } : {}),
		...(login ? { login: await loadLogin(login, cwd) } : {}),
	};
}

/**
 * The context options of a run: with a `login`, it signs in once in a context of its own (with the headers) and
 * every visit reuses the session it left; a login that throws stops the audit before any route.
 */
export async function sessionContext(
	session: AuditSession | undefined,
	url: string,
	open: (extra: SessionContext) => Promise<LoginContext>
): Promise<SessionContext> {
	if (!session) return {};
	const base: SessionContext = session.storageState ? { storageState: session.storageState } : {};
	if (!session.login) return base;
	const ctx = await open(base);
	try {
		const page = await ctx.newPage();
		await onlyForOrigin(page, session.headers, new URL(url).origin);
		await session.login(page, { url });
		return { ...base, storageState: await ctx.storageState() };
	} catch (e) {
		throw new AuditSetupError(
			`login: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`
		);
	} finally {
		await ctx.close();
	}
}
