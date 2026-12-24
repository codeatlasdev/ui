import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { detectCraft } from "./craft.ts";

const realRect = Element.prototype.getBoundingClientRect;
const realContext = HTMLCanvasElement.prototype.getContext;

// happy-dom has no canvas: this one paints `rgb()`, `rgba()` and hex over its two pixels, as a browser does.
const rgba = (css: string): number[] | null => {
	const hex = /^#(..)(..)(..)$/.exec(css) ?? /^#(.)(.)(.)$/.exec(css);
	if (hex) return [...hex.slice(1).map((h) => parseInt(h.padEnd(2, h), 16)), 1];
	const fn = /^rgba?\(([^)]+)\)$/.exec(css);
	if (!fn) return null;
	const [r, g, b, a = 1] = fn[1].split(",").map(Number);
	return [r, g, b, a];
};
const canvas = () => {
	const data = new Uint8ClampedArray(8);
	let style = [0, 0, 0, 1];
	return {
		set fillStyle(css: string) {
			style = rgba(css) ?? style;
		},
		fillRect(x: number, _y: number, w: number) {
			for (let p = x; p < x + w; p++)
				for (let c = 0; c < 3; c++)
					data[p * 4 + c] = style[c] * style[3] + data[p * 4 + c] * (1 - style[3]);
		},
		getImageData: () => ({ data }),
	};
};

beforeEach(() => {
	Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 100, 20);
	HTMLCanvasElement.prototype.getContext = canvas as never;
});
afterEach(() => {
	Element.prototype.getBoundingClientRect = realRect;
	HTMLCanvasElement.prototype.getContext = realContext;
	document.body.replaceChildren();
});

const run = async (html: string) => {
	document.body.innerHTML = `<main style="background-color: rgb(255, 255, 255); color: rgb(0, 0, 0)">${html}</main>`;
	return (await detectCraft(window, { only: ["contrast-text"] })).map((f) => f.message);
};
const grey = "color: rgb(182, 188, 198)";

describe("contrast-text (#2416)", () => {
	it("measures the text of a drawing against the box drawn under it", async () => {
		const svg = (box: string, ink: string) =>
			`<svg>${box}<text style="fill: ${ink}">5.2.0</text></svg>`;
		expect(await run(svg(`<rect style="fill: rgb(20, 20, 20)"/>`, "#fff"))).toEqual([]);
		expect((await run(svg(`<rect style="fill: rgb(20, 20, 20)"/>`, "#333")))[0]).toContain(
			"#333333 on #141414"
		);
		expect(await run(svg(`<circle style="fill: rgb(20, 20, 20)"/>`, "#fff"))).toEqual([]);
		expect(await run(svg(`<path style="fill: none"/>`, "#fff"))).toHaveLength(1);
	});

	it("reports grey text, with the ratio and both colours", async () => {
		expect(await run(`<p style="${grey}">Riverside School</p>`)).toEqual([
			'"Riverside School" is 1.90:1, under 4.5:1 (#b6bcc6 on #ffffff)',
		]);
	});

	it("reports white on a pale button, once for a repeated pair", async () => {
		const pay = `<button style="background-color: rgb(165, 180, 252); color: rgb(255, 255, 255)">Charge</button>`;
		const found = await run(pay.repeat(3));
		expect(found).toHaveLength(1);
		expect(found[0]).toContain("#ffffff on #a5b4fc), and 2 more like it");
	});

	it("lets large text pass at 3.2:1 and fails the same colour when small", async () => {
		const mid = "color: rgb(140, 140, 140)";
		expect(await run(`<h1 style="${mid}; font-size: 24px">Orders</h1>`)).toEqual([]);
		expect(await run(`<p style="${mid}; font-size: 14px">Orders</p>`)).toHaveLength(1);
	});

	it("composites alpha text, a tinted ancestor and opacity", async () => {
		const found = await run(
			`<div style="background-color: rgba(0, 0, 0, 0.5)"><p style="color: rgba(255, 255, 255, 0.5)">Tinted</p></div>
			<div style="opacity: 0.3"><p>Faded</p></div>`
		);
		expect(found[0]).toContain("#c0c0c0 on #808080");
		expect(found[1]).toContain("#b3b3b3 on #ffffff");
	});

	it("skips disabled, hidden, visually hidden and transparent text", async () => {
		expect(
			await run(`<button disabled style="${grey}">Save</button>
				<label for="n" style="${grey}">Name</label><input id="n" disabled />
				<p aria-hidden="true" style="${grey}">hidden</p>
				<div inert><p style="${grey}">inert</p></div>
				<span style="${grey}; clip-path: inset(50%)">sr only</span>
				<p style="${grey}; opacity: 0">gone</p>`)
		).toEqual([]);
	});

	it("judges a placeholder against the field's own fill", async () => {
		const sheet = document.createElement("style");
		sheet.textContent = `input::placeholder { color: rgb(182, 188, 198); }`;
		document.head.append(sheet);
		const real = window.getComputedStyle;
		// happy-dom does not resolve pseudo elements.
		globalThis.getComputedStyle = ((el: Element, pseudo?: string) =>
			pseudo === "::placeholder"
				? { color: "rgb(182, 188, 198)", opacity: "1", getPropertyValue: () => "" }
				: real.call(window, el)) as typeof getComputedStyle;
		try {
			expect(await run(`<input placeholder="Search" style="color: rgb(0, 0, 0)" />`)).toEqual([
				'placeholder "Search" is 1.90:1, under 4.5:1 (#b6bcc6 on #ffffff)',
			]);
		} finally {
			globalThis.getComputedStyle = real;
			sheet.remove();
		}
	});

	it("counts text over a gradient instead of guessing it", async () => {
		expect(
			await run(
				`<div style="background-image: linear-gradient(red, blue)"><p style="${grey}">On a picture</p></div>`
			)
		).toEqual([]);
		expect((window as unknown as { __caUnmeasured: number }).__caUnmeasured).toBe(1);
	});

	it("measures over a background that lists only empty layers", async () => {
		expect(
			await run(`<div style="background-image: none, none"><p style="${grey}">Card</p></div>`)
		).toHaveLength(1);
	});

	it("reads the fill a box paints with its own ::before, when it covers the box", async () => {
		const real = window.getComputedStyle;
		const pill = (width: string) => {
			globalThis.getComputedStyle = ((el: Element, pseudo?: string) =>
				pseudo === "::before" && el.tagName === "BUTTON"
					? {
							content: '""',
							position: "absolute",
							backgroundColor: "rgb(20, 20, 20)",
							opacity: "1",
							width,
							height: "20px",
						}
					: real.call(window, el)) as typeof getComputedStyle;
		};
		try {
			pill("100px");
			expect(await run('<button style="color: rgb(255, 255, 255)">Stride</button>')).toEqual([]);
			// A line or a dot is not the ground of the text.
			pill("3px");
			expect(await run('<button style="color: rgb(255, 255, 255)">Stride</button>')).toHaveLength(
				1
			);
		} finally {
			globalThis.getComputedStyle = real;
		}
	});

	it("counts text over a mesh painted by body::before, unless a fill covers it", async () => {
		const real = window.getComputedStyle;
		// The glass styles paint their gradient on a fixed pseudo element; happy-dom does not resolve one.
		globalThis.getComputedStyle = ((el: Element, pseudo?: string) =>
			pseudo === "::before" && el === document.body
				? { position: "fixed", backgroundImage: "radial-gradient(red, blue)" }
				: real.call(window, el, pseudo)) as typeof getComputedStyle;
		try {
			const card = `<div style="background-color: rgb(255, 255, 255)"><p style="${grey}">Card</p></div>`;
			document.body.innerHTML = `<p style="${grey}">Bare</p>${card}`;
			const found = await detectCraft(window, { only: ["contrast-text"] });
			expect(found.map((f) => f.message.split(" is ")[0])).toEqual(['"Card"']);
			expect((window as unknown as { __caUnmeasured: number }).__caUnmeasured).toBe(1);
		} finally {
			globalThis.getComputedStyle = real;
		}
	});

	it("obeys data-ca-audit-ignore", async () => {
		expect(
			await run(`<p data-ca-audit-ignore="contrast-text: a watermark" style="${grey}">x</p>`)
		).toEqual([]);
	});
});
