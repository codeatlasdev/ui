import { describe, expect, it } from "bun:test";
import { redactPii, redactUrl } from "../../src/lib/feedback/redact.js";
import { createRing } from "../../src/lib/feedback/ring.js";

describe("redactPii", () => {
	it("turns an e-mail address into [email]", () => {
		expect(redactPii("write to email@x.com now")).toBe("write to [email] now");
		expect(redactPii("a.b+c@sub.dominio.com.br, d@e.io")).toBe("[email], [email]");
	});
	it("turns a CPF, with or without punctuation, into [cpf]", () => {
		expect(redactPii("cpf 123.456.789-09 ok")).toBe("cpf [cpf] ok");
		expect(redactPii("12345678909")).toBe("[cpf]");
	});
	it("turns a card number into [card], spaces and dashes included", () => {
		expect(redactPii("4111 1111 1111 1111")).toBe("[card]");
		expect(redactPii("pay 4111-1111-1111-1111.")).toBe("pay [card].");
	});
	it("turns a bearer token and a JWT into [token]", () => {
		expect(redactPii("Authorization: Bearer abc.DEF-123_x")).toBe("Authorization: [token]");
		expect(redactPii("t=eyJhbGciOi.eyJzdWIiOi.SflKxwRJSM")).toBe("t=[token]");
	});
	it("leaves ordinary text and short numbers alone", () => {
		expect(redactPii("Error 500 at line 42 in 2026")).toBe("Error 500 at line 42 in 2026");
		// A long number that fails the card checksum is an id or a timestamp, not a card.
		expect(redactPii("at 1700000000001 ms")).toBe("at 1700000000001 ms");
		expect(redactPii("")).toBe("");
	});
});

describe("redactUrl", () => {
	it("keeps origin and path and hides every query value and the fragment", () => {
		expect(redactUrl("https://api.x.com/v1/me?token=abc&q=1#frag")).toBe(
			"https://api.x.com/v1/me?token=%5Bhidden%5D&q=%5Bhidden%5D"
		);
	});
	it("drops credentials in the address", () => {
		expect(redactUrl("https://user:pw@x.com/a")).toBe("https://x.com/a");
	});
	it("redacts PII inside the path", () => {
		expect(redactUrl("https://x.com/users/a@b.com/edit")).toBe("https://x.com/users/[email]/edit");
	});
	it("keeps a relative address as it is, query values hidden", () => {
		expect(redactUrl("/api/me?x=1")).toBe("/api/me?x=%5Bhidden%5D");
	});
});

describe("createRing", () => {
	it("keeps the newest max items and drops the oldest", () => {
		const r = createRing<number>(3);
		for (const n of [1, 2, 3, 4, 5]) r.push(n);
		expect(r.items()).toEqual([3, 4, 5]);
	});
	it("holds exactly max items before it drops one", () => {
		const r = createRing<number>(3);
		for (const n of [1, 2, 3, 4]) r.push(n);
		expect(r.items()).toEqual([2, 3, 4]);
	});
	it("returns a copy and clears", () => {
		const r = createRing<number>(2);
		r.push(1);
		r.items().push(9);
		expect(r.items()).toEqual([1]);
		r.clear();
		expect(r.items()).toEqual([]);
	});
	it("a max of 0 keeps nothing", () => {
		const r = createRing<number>(0);
		r.push(1);
		expect(r.items()).toEqual([]);
	});
});
