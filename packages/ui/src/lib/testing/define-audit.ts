/**
 * `defineAudit` (#1071): the release-audit harness a team would otherwise write by hand, with the verdict
 * behaviours of {@link auditVerdict} as the default. It generates the Playwright config (the matrix as
 * projects, `retries: 0`, an explicit `BASE_URL`, client headers per project), the spec (one test per scene,
 * one result file per visit), the shards and the report. `observeShifts` and `observeTheme` run in every visit,
 * for the ready-made `cls` and `themeFlash` detectors. Node only (it reads and writes files); it imports
 * no Playwright at runtime.
 *
 * ```ts
 * // tests/audit/audit.ts
 * import { cls, focus, themeFlash } from "@codeatlasdev/ui/testing/audit";
 * import { defineAudit } from "@codeatlasdev/ui/testing/audit/node";
 * export const audit = defineAudit<Page>({
 *   scenes: [{ name: "home", path: "/" }],
 *   dynamic: [{ source: "/api/orders/ids", load: loadIds, scene: (id) => ({ name: `order/${id}`, path: `/orders/${id}` }) }],
 *   detectors: { cls: ({ page }) => cls(page), themeFlash: ({ page }) => themeFlash(page), focus: ({ page }) => focus(page) },
 *   waivers: [],
 * });
 * // playwright.config.ts:   export default defineConfig(audit.config({ testDir: "./tests/audit", use: devices["Desktop Chrome"] }));
 * // tests/audit/audit.spec.ts:  audit.register(test);
 * // before the run:  await audit.prepare();    after it:  const v = await audit.finish(); process.exit(v.ok ? 0 : 1);
 * ```
 *
 * Environment: `BASE_URL` (required), `AUDIT_SLOW_API=1`, `AUDIT_PROJECTS=a,b` (exact names), `AUDIT_ONLY=x,y`
 * (scenes whose name contains one), `AUDIT_SHARD=i/n` (this machine runs and judges the i-th of n parts).
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { observeTheme } from "./audit-detectors.js";
import { observeShifts } from "./detectors.js";
import {
	type AuditFinding,
	auditVerdict,
	auditVisit,
	clientHeaders,
	type DetectorFinding,
	type Discovery,
	discover,
	expectedVisits,
	formatReport,
	hash,
	type RoutablePage,
	requireBaseUrl,
	slowApi,
	slowApiEnabled,
	type Verdict,
	type VisitKey,
	type VisitRecord,
	type Waiver,
} from "./release-audit.js";

export type { AuditFinding };

/** One cell of the matrix: a viewport, a colour scheme, and whether the pointer is touch. */
export interface AuditProject {
	name: string;
	viewport: { width: number; height: number };
	colorScheme: "light" | "dark";
	touch: boolean;
}

/** Four viewports (1440, 1920 wide; 390, 360 phone) in light and dark: the matrix of the guide. */
export const AUDIT_MATRIX: AuditProject[] = [
	{ id: "desktop-1440", viewport: { width: 1440, height: 900 }, touch: false },
	{ id: "desktop-1920", viewport: { width: 1920, height: 1080 }, touch: false },
	{ id: "phone-390", viewport: { width: 390, height: 844 }, touch: true },
	{ id: "phone-360", viewport: { width: 360, height: 800 }, touch: true },
].flatMap(({ id, viewport, touch }) =>
	(["light", "dark"] as const).map((colorScheme) => ({
		name: `${id}-${colorScheme}`,
		viewport,
		colorScheme,
		touch,
	}))
);

/** What a visit needs of a Playwright `Page`. */
export interface AuditPage extends RoutablePage {
	goto(url: string): Promise<unknown>;
	addInitScript(script: () => void): Promise<unknown>;
}

export interface AuditScene<P extends AuditPage = AuditPage> {
	/** Unique. It names the visit in the report and in the result file. */
	name: string;
	path: string;
	/** Resolves when the screen has its data. Wait for an element, not a time. */
	ready?: (page: P) => Promise<void>;
}

/** Scenes for dynamic records: the ids come from an API, and a failing API fails the run. */
export interface DynamicScenes<P extends AuditPage = AuditPage> {
	source: string;
	load: () => Promise<string[]> | string[];
	scene: (id: string) => AuditScene<P>;
}

export interface VisitContext<P extends AuditPage = AuditPage> {
	page: P;
	scene: AuditScene<P>;
	project: AuditProject;
}

export interface DefineAuditOptions<P extends AuditPage = AuditPage> {
	scenes: AuditScene<P>[];
	dynamic?: DynamicScenes<P>[];
	/** @default AUDIT_MATRIX */
	projects?: AuditProject[];
	detectors: Record<
		string,
		(ctx: VisitContext<P>) => Promise<readonly DetectorFinding[]> | readonly DetectorFinding[]
	>;
	waivers?: Waiver[];
	/** Where the expected list, the results of every visit and the report go. @default "audit-results" */
	outDir?: string;
	/** @default process.env */
	env?: Record<string, string | undefined>;
}

/** `i/n`: the i-th of n parts (1-based). */
export interface Shard {
	index: number;
	total: number;
}

/** Reads `AUDIT_SHARD`. Throws on anything but `i/n` with 1 <= i <= n. */
export function parseShard(raw: string | undefined): Shard | undefined {
	if (raw === undefined || raw === "") return undefined;
	const m = /^(\d+)\/(\d+)$/.exec(raw.trim());
	const index = Number(m?.[1]);
	const total = Number(m?.[2]);
	if (!m || index < 1 || total < 1 || index > total)
		throw new Error(`AUDIT_SHARD must be i/n with 1 <= i <= n (got "${raw}")`);
	return { index, total };
}

/**
 * The visits of a run: scenes x projects, narrowed by `only`, `projectFilter` and `shard`. A filter that
 * names nothing known throws: auditing nothing must not look like a pass.
 */
export function selectVisits(input: {
	scenes: readonly string[];
	projects: readonly string[];
	only?: readonly string[];
	projectFilter?: readonly string[];
	shard?: Shard;
}): VisitKey[] {
	let projects = [...input.projects];
	if (input.projectFilter?.length) {
		for (const p of input.projectFilter)
			if (!projects.includes(p))
				throw new Error(
					`AUDIT_PROJECTS names ${p}, which is not a project (${projects.join(", ")})`
				);
		projects = projects.filter((p) => input.projectFilter?.includes(p));
	}
	let scenes = [...input.scenes];
	if (input.only?.length) {
		for (const o of input.only)
			if (!scenes.some((s) => s.includes(o))) throw new Error(`AUDIT_ONLY "${o}" matches no scene`);
		scenes = scenes.filter((s) => input.only?.some((o) => s.includes(o)));
	}
	const visits = expectedVisits(scenes, projects);
	const { shard } = input;
	// By hash of the visit, not by position: adding a scene does not move every other visit to another shard.
	return shard
		? visits.filter((v) => hash(`${v.project}\n${v.scene}`) % shard.total === shard.index - 1)
		: visits;
}

const list = (raw: string | undefined) =>
	raw
		?.split(",")
		.map((x) => x.trim())
		.filter(Boolean);

/** The file of one visit: readable, and unique even when two scene names differ only by punctuation. */
const visitFile = (v: VisitKey) =>
	`${v.project}__${v.scene.replace(/[^\w.-]+/g, "_")}__${hash(v.scene).toString(36)}.json`;

interface Expected {
	scenes: string[];
	dynamic: Discovery[];
	projects: string[];
	expected: VisitKey[];
}

/** A Playwright config: what `audit.config()` returns, to pass to `defineConfig`. */
export interface AuditConfig {
	testDir: string;
	fullyParallel: true;
	retries: 0;
	use: { baseURL: string };
	projects: {
		name: string;
		use: {
			viewport: { width: number; height: number };
			colorScheme: "light" | "dark";
			hasTouch: boolean;
			isMobile: boolean;
			reducedMotion: "reduce";
			extraHTTPHeaders: Record<"X-Forwarded-For", string>;
		} & Record<string, unknown>;
	}[];
}

export function defineAudit<P extends AuditPage = AuditPage>(o: DefineAuditOptions<P>) {
	const env = o.env ?? process.env;
	const outDir = o.outDir ?? "audit-results";
	const visitsDir = join(outDir, "visits");
	const expectedFile = join(outDir, "expected-scenes.json");
	const allProjects = o.projects ?? AUDIT_MATRIX;
	const projectFilter = list(env.AUDIT_PROJECTS);
	const only = list(env.AUDIT_ONLY);
	const shard = parseShard(env.AUDIT_SHARD);
	const projectNames = allProjects.map((p) => p.name);
	const staticNames = o.scenes.map((s) => s.name);
	const dupe = staticNames.find((n, i) => staticNames.indexOf(n) !== i);
	if (dupe) throw new Error(`defineAudit: two scenes are named ${dupe}`);

	const readExpected = (): Expected => {
		try {
			return JSON.parse(readFileSync(expectedFile, "utf8")) as Expected;
		} catch {
			throw new Error(
				`no ${expectedFile}: run audit.prepare() before the visits and audit.finish()`
			);
		}
	};
	/** The scenes of the run: the static ones, and the dynamic ones from the ids `prepare` recorded. */
	const scenesOf = (e: Expected): AuditScene<P>[] => [
		...o.scenes,
		...(o.dynamic ?? []).flatMap((d) =>
			(e.dynamic.find((x) => x.source === d.source)?.ids ?? []).map(d.scene)
		),
	];

	return {
		/** The projects of this run (`AUDIT_PROJECTS` applied). */
		projects: allProjects.filter((p) => !projectFilter?.length || projectFilter.includes(p.name)),

		/** For `defineConfig`. Throws without an explicit `BASE_URL`. `extra.use` (e.g. a Playwright device) goes on every project. */
		config(extra: { testDir: string; use?: Record<string, unknown> }): AuditConfig {
			const baseURL = requireBaseUrl(env);
			const chosen = allProjects.filter(
				(p) => !projectFilter?.length || projectFilter.includes(p.name)
			);
			return {
				testDir: extra.testDir,
				fullyParallel: true,
				retries: 0, // a flaky audit hides real findings
				use: { baseURL },
				projects: chosen.map((p) => ({
					name: p.name,
					use: {
						...extra.use,
						viewport: p.viewport,
						colorScheme: p.colorScheme,
						hasTouch: p.touch,
						isMobile: p.touch,
						reducedMotion: "reduce" as const,
						extraHTTPHeaders: clientHeaders(p.name, projectNames),
					},
				})),
			};
		},

		/**
		 * Before the run: discovers the dynamic scenes, clears the results of the last run and writes
		 * `expected-scenes.json`, the list the verdict is checked against. A failed discovery is written
		 * down and fails the verdict; it does not silently drop scenes.
		 */
		async prepare(): Promise<Expected> {
			const dynamic = await Promise.all((o.dynamic ?? []).map((d) => discover(d.source, d.load)));
			const failed = dynamic.filter((d) => d.error !== undefined);
			const scenes = [
				...staticNames,
				...(o.dynamic ?? []).flatMap((d, i) => dynamic[i].ids.map((id) => d.scene(id).name)),
			];
			// A discovery that failed has no ids; the filters must not throw on scenes it would have found.
			const expected = scenes.length
				? selectVisits({ scenes, projects: projectNames, only, projectFilter, shard })
				: [];
			rmSync(outDir, { recursive: true, force: true });
			mkdirSync(visitsDir, { recursive: true });
			const out: Expected = {
				scenes: [...scenes],
				dynamic: dynamic.map(({ source, ids, error }) => ({
					source,
					ids,
					...(error ? { error } : {}),
				})),
				projects: projectNames,
				expected,
			};
			writeFileSync(expectedFile, `${JSON.stringify(out, null, 2)}\n`);
			if (failed.length)
				console.error(failed.map((d) => `discovery of ${d.source} failed: ${d.error}`).join("\n"));
			return out;
		},

		/** The spec: one test per scene. Call it from the spec file with Playwright's `test`. */
		register(
			test: (
				name: string,
				fn: (args: { page: P }, info: { project: { name: string } }) => Promise<void>
			) => void
		): void {
			for (const scene of scenesOf(readExpected()))
				test(scene.name, async ({ page }, info) => {
					await this.visit(page, scene.name, info.project.name);
				});
		},

		/**
		 * One visit: the slow API when `AUDIT_SLOW_API=1`, shift tracking, the page, the scene's `ready`, then
		 * every detector (a throw is recorded, not fatal). Writes the result file. `null` when this visit is
		 * not part of the run (filtered out or in another shard).
		 */
		async visit(page: P, sceneName: string, projectName: string): Promise<VisitRecord | null> {
			const exp = readExpected();
			const scene = scenesOf(exp).find((s) => s.name === sceneName);
			if (!scene) throw new Error(`visit: no scene named ${sceneName}`);
			const project = allProjects.find((p) => p.name === projectName);
			if (!project) throw new Error(`visit: no project named ${projectName}`);
			if (!exp.expected.some((v) => v.scene === sceneName && v.project === projectName))
				return null;

			if (slowApiEnabled(env)) await slowApi(page);
			await page.addInitScript(observeShifts);
			await page.addInitScript(observeTheme);
			await page.goto(scene.path);
			await scene.ready?.(page);
			const ctx: VisitContext<P> = { page, scene, project };
			const record = await auditVisit(
				sceneName,
				projectName,
				Object.fromEntries(Object.entries(o.detectors).map(([name, run]) => [name, () => run(ctx)]))
			);
			writeFileSync(join(visitsDir, visitFile(record)), JSON.stringify(record));
			return record;
		},

		/** After the run: the verdict over every result file, written to `report.json` and `report.md`. */
		async finish(): Promise<Verdict> {
			const exp = readExpected();
			const visits: VisitRecord[] = [];
			for (const f of readdirSync(visitsDir).filter((f) => f.endsWith(".json"))) {
				try {
					visits.push(JSON.parse(readFileSync(join(visitsDir, f), "utf8")) as VisitRecord);
				} catch {} // an unreadable file is a visit with no result: the verdict reports it missing
			}
			const verdict = auditVerdict({
				expected: exp.expected,
				visits,
				waivers: o.waivers,
				discovery: exp.dynamic,
			});
			writeFileSync(join(outDir, "report.json"), `${JSON.stringify(verdict, null, 2)}\n`);
			writeFileSync(join(outDir, "report.md"), formatReport(verdict));
			return verdict;
		},
	};
}
