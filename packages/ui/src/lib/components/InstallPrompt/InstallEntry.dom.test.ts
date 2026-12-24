import { afterEach, describe, expect, it, mock } from "bun:test";
import {
	checkA11y,
	click,
	render,
	until,
} from "../../../../tests/_helpers/dom-layer/render.svelte.ts";
import { detectEnv } from "../../pwa/detect.ts";
import { takeInstall } from "../../pwa/install-event.ts";
import InstallEntry from "./InstallEntry.svelte";

const IOS =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const at = (userAgent: string, more = {}) => detectEnv({ userAgent, ...more });
afterEach(() => takeInstall());

describe("InstallEntry (#2571)", () => {
	it("calls the browser's prompt where it offered one, even before the row mounted", async () => {
		const prompt = mock(async () => {});
		const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
			prompt,
			userChoice: Promise.resolve({ outcome: "accepted" }),
		});
		dispatchEvent(event);
		const { container, getByRole } = render(InstallEntry, {
			env: at("Mozilla/5.0 (Linux; Android 15) Chrome/140 Safari/537"),
		});
		expect(await checkA11y(container)).toHaveNoViolations();
		await click(getByRole("button", { name: /Install app/ }));
		expect(prompt).toHaveBeenCalledTimes(1);
	});

	for (const [name, ua] of [
		["iOS Safari", IOS],
		["Firefox Android", "Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0"],
		[
			"desktop Safari",
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
		],
	] as const) {
		it(`opens the steps on ${name}`, async () => {
			const { getByRole } = render(InstallEntry, { env: at(ua) });
			await click(getByRole("button", { name: /Install app/ }));
			expect(await until(() => document.querySelector("dialog .ca-install-guide"))).not.toBeNull();
		});
	}

	it("says so where nothing can install, and is not a button", async () => {
		const { container, queryByRole } = render(InstallEntry, {
			env: at("Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0"),
		});
		expect(container.textContent).toContain("can't install");
		expect(queryByRole("button")).toBeNull();
		expect(await checkA11y(container)).toHaveNoViolations();
	});

	it("is nothing in an installed app", () => {
		const { container } = render(InstallEntry, { env: at(IOS, { displayModeStandalone: true }) });
		expect(container.textContent?.trim()).toBe("");
	});
});
