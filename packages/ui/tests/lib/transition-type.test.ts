import { describe, expect, it } from "bun:test";
import { transitionType } from "../../src/lib/motion/transition-type.js";
import { defineRoutes } from "../../src/lib/utils/routes.js";

// #2338: the app had to infer push, pop or tab from the registry itself.
const routes = defineRoutes({
	"/": { title: "Home", tab: true },
	"/chats": { title: "Chats", tab: true, parent: "/" },
	"/chats/:id": { title: "Chat", parent: "/chats" },
	"/chats/:id/info": { title: "Info", parent: "/chats/:id" },
	"/settings": { title: "Settings", tab: true },
	"/help": { title: "Help" },
});

describe("transitionType", () => {
	it("pushes to a descendant and pops to an ancestor", () => {
		expect(transitionType(routes, "/chats", "/chats/1/info")).toBe("push");
		expect(transitionType(routes, "/chats/1/info?q=1", "/chats/1/")).toBe("pop");
	});

	it("is a tab change between tab roots, whatever their parents", () => {
		expect(transitionType(routes, "/", "/chats")).toBe("tab");
		expect(transitionType(routes, "/chats/1", "/settings")).toBe("tab");
	});

	it("goes by depth between unrelated screens", () => {
		expect(transitionType(routes, "/chats/1", "/help")).toBe("pop");
		expect(transitionType(routes, "/help", "/chats/1")).toBe("push");
		expect(transitionType(routes, "/chats/1", "/chats/2")).toBe("push");
	});
});
