import { describe, expect, it, spyOn } from "bun:test";
import { decideBack, defineRoutes } from "../../src/lib/utils/routes";

const routes = defineRoutes({
	"/": { title: "Hoje", tab: true },
	"/propostas": {
		title: "Propostas",
		tab: true,
		mode: "workspace",
		create: { label: "Nova proposta", href: "/propostas/nova", can: true },
	},
	"/propostas/:id": { title: (p) => `Proposta ${p.id}`, parent: "/propostas" },
	"/propostas/nova": { title: "Nova proposta", parent: "/propostas" },
	"/propostas/:id/itens": { title: "Itens", parent: "/propostas/:id" },
	"/mais": { title: "Mais", tab: true, parent: "/" },
	"/clientes": {
		title: "Clientes",
		tab: true,
		create: { label: "Novo cliente", href: "/clientes/novo", can: false },
	},
});

describe("defineRoutes (#1180)", () => {
	it("resolves title, mode and parent from one entry", () => {
		expect(routes.title("/propostas")).toBe("Propostas");
		expect(routes.mode("/propostas")).toBe("workspace");
		expect(routes.parent("/propostas/nova")).toBe("/propostas");
	});

	it("prefers a literal route over a param route", () => {
		expect(routes.title("/propostas/nova")).toBe("Nova proposta");
		expect(routes.title("/propostas/12")).toBe("Proposta 12");
	});

	it("fills the parent params from the matched path", () => {
		expect(routes.parent("/propostas/12/itens")).toBe("/propostas/12");
	});

	it("ignores query, hash and a trailing slash", () => {
		expect(routes.title("/propostas/?q=1#x")).toBe("Propostas");
	});

	it("lists the ancestors of a route for a breadcrumb", () => {
		expect(routes.trail("/propostas/12/itens")).toEqual([
			{ path: "/propostas", title: "Propostas" },
			{ path: "/propostas/12", title: "Proposta 12" },
			{ path: "/propostas/12/itens", title: "Itens" },
		]);
	});

	it("finds the tab a route belongs to", () => {
		expect(routes.tabRoot("/propostas/12/itens")).toBe("/propostas");
		expect(routes.tabRoot("/")).toBe("/");
		expect(routes.tabs()).toEqual(["/", "/propostas", "/mais", "/clientes"]);
	});

	it("shows Back below a tab root and never on it", () => {
		expect(routes.showsBack("/propostas/12")).toBe(true);
		expect(routes.showsBack("/propostas")).toBe(false);
		expect(routes.showsBack("/")).toBe(false);
		expect(routes.showsBack("/mais")).toBe(false);
	});

	it("shows the create action only while can is true", () => {
		expect(routes.create("/propostas")).toEqual({
			label: "Nova proposta",
			href: "/propostas/nova",
		});
		expect(routes.create("/clientes")).toBeUndefined();
		let allowed = false;
		const live = defineRoutes({
			"/a": { title: "A", create: { label: "+", href: "/a/new", can: () => allowed } },
		});
		expect(live.create("/a")).toBeUndefined();
		allowed = true;
		expect(live.create("/a")?.href).toBe("/a/new");
	});

	it("follows a changed title everywhere it is read", () => {
		const a = defineRoutes({ "/x": { title: "Antes" } });
		const b = defineRoutes({ "/x": { title: "Depois" } });
		for (const r of [a, b]) {
			expect(r.trail("/x")[0].title).toBe(r.title("/x") as string);
			expect(r.commands(() => {})[0].label).toBe(r.title("/x") as string);
		}
		expect(b.commands(() => {})[0].label).toBe("Depois");
	});

	it("turns static routes into palette commands that navigate", () => {
		const went: string[] = [];
		const cmds = routes.commands((p) => went.push(p));
		expect(cmds.map((c) => c.label)).toEqual([
			"Hoje",
			"Propostas",
			"Nova proposta",
			"Mais",
			"Clientes",
		]);
		cmds[1].run();
		expect(went).toEqual(["/propostas"]);
	});

	it("warns once in dev for a route with no entry", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		expect(routes.title("/ninguem-registrou")).toBeUndefined();
		routes.parent("/ninguem-registrou");
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0][0])).toContain("/ninguem-registrou");
		warn.mockRestore();
	});

	it("warns when a parent is not a key of the map", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		defineRoutes({ "/a": { title: "A", parent: "/missing-parent" } });
		expect(warn).toHaveBeenCalledTimes(1);
		warn.mockRestore();
	});

	it("stops a parent cycle instead of looping", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		const loop = defineRoutes({
			"/a": { title: "A", parent: "/b" },
			"/b": { title: "B", parent: "/a" },
		});
		expect(loop.trail("/a").length).toBeLessThanOrEqual(2);
		expect(loop.tabRoot("/a")).toBeUndefined();
		warn.mockRestore();
	});
});

describe("decideBack (#1103)", () => {
	it("closes an open overlay before anything else", () => {
		expect(decideBack({ overlay: true, depth: 3, parent: "/a" })).toEqual({ kind: "overlay" });
	});
	it("goes back in the app history when there is one", () => {
		expect(decideBack({ overlay: false, depth: 1, parent: "/a" })).toEqual({ kind: "history" });
	});
	it("goes to the declared parent on a direct entry", () => {
		expect(decideBack({ overlay: false, depth: 0, parent: "/a/b" })).toEqual({
			kind: "parent",
			to: "/a/b",
		});
	});
	it("does nothing on a root without history", () => {
		expect(decideBack({ overlay: false, depth: 0 })).toEqual({ kind: "none" });
	});
});
