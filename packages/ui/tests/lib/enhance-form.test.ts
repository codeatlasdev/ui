import { afterAll, afterEach, beforeEach, describe, expect, it } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
afterAll(() => GlobalRegistrator.unregister());

const { enhanceForm } = await import("../../src/lib/forms/enhance-form.js");
const { getGroup, registerLocale } = await import("../../src/lib/i18n/catalog.js");
const { forms } = await import("../../src/lib/i18n/groups/forms.js");

const MARKUP = `<form class="ca-sform" action="/api/lead" method="post">
  <div class="ca-sform__field"><label for="n">Name</label><input id="n" name="name" required></div>
  <div class="ca-sform__field"><label for="e">Email</label><input id="e" name="email" type="email" required aria-describedby="hint"><p id="hint">We reply in a day</p></div>
  <button type="submit">Send</button>
</form>`;

const form = () => document.querySelector("form") as HTMLFormElement;
const field = (name: string) => form().elements.namedItem(name) as HTMLInputElement;
const status = () => form().querySelector("[data-ca-form-status]") as HTMLElement;
const submit = () => {
	const e = new Event("submit", { bubbles: true, cancelable: true });
	form().dispatchEvent(e);
	return e;
};
const fill = (name: string, value: string) => {
	field(name).value = value;
	field(name).dispatchEvent(new Event("input", { bubbles: true }));
};
const respond = (status: number, body?: unknown) => async () =>
	new Response(body === undefined ? null : JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});

let calls: { url: string; init: RequestInit }[] = [];
const fetching =
	(impl: () => Promise<Response>) => (url: string | URL | Request, init?: RequestInit) => {
		calls.push({ url: String(url), init: init ?? {} });
		return impl();
	};
let off: () => void = () => {};

/** What the shared `announce()` region holds, per politeness. */
const spoken = (p: "polite" | "assertive") =>
	document.querySelector(`[data-ca-announcer="${p}"]`)?.textContent ?? "";

beforeEach(() => {
	// `announce()` fills its region on the next frame: run frames at once.
	(globalThis as { requestAnimationFrame: unknown }).requestAnimationFrame = (cb: () => void) => {
		cb();
		return 0;
	};
	document.body.innerHTML = MARKUP;
	document.documentElement.lang = "en";
	calls = [];
});
afterEach(() => off());

describe("enhanceForm: validation (#755)", () => {
	it("stops an invalid submit and gives each bad field one message", () => {
		off = enhanceForm(form());
		const e = submit();
		expect(e.defaultPrevented).toBe(true);
		for (const name of ["name", "email"]) {
			const control = field(name);
			expect(control.getAttribute("aria-invalid")).toBe("true");
			const msg = form().querySelector(`[data-ca-error-for="${name}"]`);
			expect(msg?.textContent?.length).toBeGreaterThan(0);
			expect(control.getAttribute("aria-describedby")).toContain(msg?.id as string);
		}
		expect(form().querySelectorAll(".ca-sform__error")).toHaveLength(2);
	});

	it("keeps the description a field already had", () => {
		off = enhanceForm(form());
		submit();
		expect(field("email").getAttribute("aria-describedby")?.split(" ")).toContain("hint");
	});

	it("focuses the first invalid field, shows the summary and announces it assertively", () => {
		off = enhanceForm(form());
		submit();
		expect(document.activeElement).toBe(field("name"));
		expect(status().hasAttribute("role")).toBe(false);
		expect(status().hasAttribute("aria-live")).toBe(false);
		expect(spoken("assertive")).toBe("Fix 2 fields to continue");
		expect(status().textContent).toBe("Fix 2 fields to continue");
		expect(status().getAttribute("data-state")).toBe("error");
	});

	it("clears a field's message when it becomes valid, and drops only its own description", () => {
		off = enhanceForm(form());
		submit();
		fill("name", "Ana");
		expect(field("name").hasAttribute("aria-invalid")).toBe(false);
		expect(form().querySelector('[data-ca-error-for="name"]')).toBeNull();
		expect(field("email").getAttribute("aria-invalid")).toBe("true");
		fill("email", "ana@acme.test");
		expect(field("email").getAttribute("aria-describedby")).toBe("hint");
	});

	it("speaks pt-BR from the page language, and a `messages` override wins", () => {
		document.documentElement.lang = "pt-BR";
		off = enhanceForm(form());
		submit();
		expect(status().textContent).toBe("Corrija 2 campos para continuar");
		off();
		off = enhanceForm(form(), { messages: { errorSummary: (n) => `${n} to fix` } });
		submit();
		expect(status().textContent).toBe("2 to fix");
	});

	it("without an endpoint a valid form submits natively", () => {
		document.body.innerHTML = MARKUP.replace('action="/api/lead" ', "");
		off = enhanceForm(form());
		fill("name", "Ana");
		fill("email", "ana@acme.test");
		expect(submit().defaultPrevented).toBe(false);
	});
});

describe("enhanceForm: sending (#755)", () => {
	const valid = () => {
		fill("name", "Ana");
		fill("email", "ana@acme.test");
	};

	it("posts the form data to the endpoint, then resets and moves focus to the status", async () => {
		off = enhanceForm(form(), { fetch: fetching(respond(200, { ok: true })) as typeof fetch });
		valid();
		const e = submit();
		expect(e.defaultPrevented).toBe(true);
		expect(status().textContent).toBe("Sending…");
		expect(spoken("polite")).toBe("Sending…");
		expect(form().getAttribute("aria-busy")).toBe("true");
		await Bun.sleep(0);
		expect(calls).toHaveLength(1);
		expect(calls[0]?.url).toBe("/api/lead");
		expect(calls[0]?.init.method).toBe("POST");
		expect(((calls[0] as { init: RequestInit }).init.body as FormData).get("email")).toBe(
			"ana@acme.test"
		);
		expect(field("name").value).toBe("");
		expect(status().textContent).toBe("Sent. Thank you!");
		expect(spoken("polite")).toBe("Sent. Thank you!");
		expect(status().getAttribute("data-state")).toBe("success");
		expect(status().getAttribute("tabindex")).toBe("-1");
		expect(document.activeElement).toBe(status());
		expect(form().hasAttribute("aria-busy")).toBe(false);
	});

	it("does not send twice while a request is in flight", async () => {
		off = enhanceForm(form(), { fetch: fetching(respond(200)) as typeof fetch });
		valid();
		submit();
		submit();
		await Bun.sleep(0);
		expect(calls).toHaveLength(1);
	});

	it("maps an API error with a field onto that field, keeps the data and focuses it", async () => {
		off = enhanceForm(form(), {
			fetch: fetching(
				respond(422, { error: "Email already used", field: "email" })
			) as typeof fetch,
		});
		valid();
		submit();
		await Bun.sleep(0);
		expect(field("email").value).toBe("ana@acme.test");
		expect(field("email").getAttribute("aria-invalid")).toBe("true");
		expect(form().querySelector('[data-ca-error-for="email"]')?.textContent).toBe(
			"Email already used"
		);
		expect(document.activeElement).toBe(field("email"));
		expect(status().getAttribute("data-state")).toBe("error");
	});

	it("says too many attempts on 429 and keeps what was typed", async () => {
		off = enhanceForm(form(), { fetch: fetching(respond(429)) as typeof fetch });
		valid();
		submit();
		await Bun.sleep(0);
		expect(status().textContent).toBe("Too many attempts. Wait a moment and try again.");
		expect(field("name").value).toBe("Ana");
		expect(document.activeElement).toBe(status());
	});

	it("says there is no connection when the request throws, and keeps what was typed", async () => {
		off = enhanceForm(form(), {
			fetch: fetching(() => Promise.reject(new TypeError("Failed to fetch"))) as typeof fetch,
		});
		valid();
		submit();
		await Bun.sleep(0);
		expect(status().textContent).toBe("No connection. What you typed is kept; try again.");
		expect(field("name").value).toBe("Ana");
		expect(form().hasAttribute("aria-busy")).toBe(false);
	});

	it("shows the API's own message for a failure without a field", async () => {
		off = enhanceForm(form(), {
			fetch: fetching(respond(500, { error: "Mail is down" })) as typeof fetch,
		});
		valid();
		submit();
		await Bun.sleep(0);
		expect(status().textContent).toBe("Mail is down");
		expect(spoken("assertive")).toBe("Mail is down");
	});

	it("calls onSuccess with the response and the form", async () => {
		const seen: unknown[] = [];
		off = enhanceForm(form(), {
			fetch: fetching(respond(200)) as typeof fetch,
			onSuccess: (res, f) => seen.push(res.status, f),
		});
		valid();
		submit();
		await Bun.sleep(0);
		expect(seen).toEqual([200, form()]);
	});

	it("sends JSON when asked", async () => {
		off = enhanceForm(form(), { json: true, fetch: fetching(respond(200)) as typeof fetch });
		valid();
		submit();
		await Bun.sleep(0);
		expect(calls[0]?.init.body).toBe('{"name":"Ana","email":"ana@acme.test"}');
		expect(
			((calls[0] as { init: RequestInit }).init.headers as Record<string, string>)["content-type"]
		).toBe("application/json");
	});
});

describe("enhanceForm: the page's own words (#1837)", () => {
	const msg = (name: string) => form().querySelector(`[data-ca-error-for="${name}"]`)?.textContent;

	it("takes a field's message from fieldMessages, per validity state, over the browser's", () => {
		off = enhanceForm(form(), {
			fieldMessages: {
				name: "Tell us your name",
				email: { valueMissing: "Email, please", typeMismatch: "That is not an email" },
			},
		});
		submit();
		expect(msg("name")).toBe("Tell us your name");
		expect(msg("email")).toBe("Email, please");
		fill("email", "not-an-email");
		expect(msg("email")).toBe("That is not an email");
	});

	it("reads a locale registered under the forms group, like every forms component", () => {
		registerLocale("eo", {
			forms: { fieldInvalid: "Revisa este campo", errorSummary: () => "Corrige" },
		});
		document.documentElement.lang = "eo";
		off = enhanceForm(form());
		submit();
		expect(status().textContent).toBe("Corrige");
		expect(getGroup(forms, "eo").errorSummary(1)).toBe("Corrige");
	});

	it("falls back to the browser's message for a state the dictionary leaves out", () => {
		off = enhanceForm(form(), { fieldMessages: { email: { typeMismatch: "Not an email" } } });
		submit();
		expect(msg("email")).toBe(field("email").validationMessage || "Check this field");
	});

	it("sends a checkbox without a value as a boolean, checked or not, in JSON", async () => {
		form().insertAdjacentHTML(
			"afterbegin",
			'<input type="checkbox" name="news" checked><input type="checkbox" name="terms"><input type="checkbox" name="plan" value="pro" checked>'
		);
		off = enhanceForm(form(), { json: true, fetch: fetching(respond(200)) as typeof fetch });
		fill("name", "Ana");
		fill("email", "ana@acme.test");
		submit();
		await Bun.sleep(0);
		expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
			news: true,
			terms: false,
			plan: "pro",
			name: "Ana",
			email: "ana@acme.test",
		});
	});
});

describe("enhanceForm: teardown (#755)", () => {
	it("destroy takes the enhancement away, native validation included", () => {
		off = enhanceForm(form());
		expect(form().noValidate).toBe(true);
		off();
		expect(form().noValidate).toBe(false);
		expect(submit().defaultPrevented).toBe(false);
	});
});

describe("enhanceForm: validate on blur, the page's own words, one press (#2221)", () => {
	const leave = (name: string, to: Element | null = null) =>
		field(name).dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: to }));
	const invalid = (name: string) => field(name).getAttribute("aria-invalid");

	it("shows the message of a wrong value when the person leaves the field", () => {
		off = enhanceForm(form(), { validateOn: "blur" });
		leave("email");
		expect(invalid("email")).toBeNull(); // empty: not wrong yet
		fill("email", "ana@");
		expect(invalid("email")).toBeNull();
		leave("email");
		expect(invalid("email")).toBe("true");
		fill("email", "ana@acme.com");
		expect(invalid("email")).toBeNull();
	});

	it("leaves the check to the submit when the focus goes to the button", () => {
		off = enhanceForm(form(), { validateOn: "blur" });
		fill("email", "ana@");
		leave("email", form().querySelector("button"));
		expect(invalid("email")).toBeNull();
	});

	it("checks on submit only, by default", () => {
		off = enhanceForm(form());
		fill("email", "ana@");
		leave("email");
		expect(invalid("email")).toBeNull();
	});

	it("shows the page's text for a server error, and the API's when it gives none", async () => {
		const answer = { field: "email", error: "Invalid email", code: "bad_email" };
		const seen: unknown[] = [];
		off = enhanceForm(form(), {
			fetch: fetching(respond(422, answer)) as typeof fetch,
			errorMessage: (body, status) => {
				seen.push([body, status]);
				return seen.length === 1 ? "E-mail inválido" : undefined;
			},
		});
		fill("name", "Ana");
		fill("email", "ana@acme.com");
		submit();
		await until(() => invalid("email") === "true");
		expect(field("email").parentElement?.querySelector(".ca-sform__error")?.textContent).toBe(
			"E-mail inválido"
		);
		expect(seen).toEqual([[answer, 422]]);
		fill("email", "ana@acme.org");
		submit();
		await until(() => seen.length === 2 && invalid("email") === "true");
		expect(field("email").parentElement?.querySelector(".ca-sform__error")?.textContent).toBe(
			"Invalid email"
		);
	});

	it("marks the button unavailable while it sends, and keeps the focus on it", async () => {
		let answer: (r: Response) => void = () => {};
		off = enhanceForm(form(), {
			fetch: fetching(() => new Promise<Response>((r) => (answer = r))) as typeof fetch,
			onError: () => {},
		});
		const button = form().querySelector("button") as HTMLButtonElement;
		fill("name", "Ana");
		fill("email", "ana@acme.com");
		button.focus();
		submit();
		expect(button.getAttribute("aria-disabled")).toBe("true");
		expect(button.disabled).toBe(false);
		expect(document.activeElement).toBe(button);
		submit();
		expect(calls).toHaveLength(1);
		answer(new Response(null, { status: 500 }));
		await until(() => !button.hasAttribute("aria-disabled"));
	});
});

async function until(done: () => boolean) {
	for (let i = 0; i < 50 && !done(); i++) await Promise.resolve();
	expect(done()).toBe(true);
}
