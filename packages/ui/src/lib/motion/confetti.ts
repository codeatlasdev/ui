// The confetti engine, loaded by `celebrate()` on demand: nothing here is in the entry's first chunk.
const DURATION = 2800;
const GRAVITY = 900;
const TONES = [
	"--ca-brand-main",
	"--ca-semantic-success",
	"--ca-semantic-warning",
	"--ca-semantic-info",
	"--ca-semantic-error",
];

export interface Celebration {
	/** How many particles flew. */
	readonly particles: number;
	/** Settles when the canvas is gone, whether it ran out or was cancelled. */
	readonly done: Promise<void>;
	/** Stops now and removes the canvas. */
	cancel(): void;
}

export interface BurstOptions {
	particles: number;
	/** Fan width in degrees, centred upward. */
	spread: number;
	/** Where the burst starts, as a share of the viewport (0 to 1). */
	origin: { x: number; y: number };
	/** Fill colors; default the brand and the four semantic tones. */
	colors?: string[];
}

interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	spin: number;
	turn: number;
	color: string;
}

export function burst(o: BurstOptions): Celebration {
	const root = getComputedStyle(document.documentElement);
	const colors = o.colors ?? TONES.map((t) => root.getPropertyValue(t).trim()).filter(Boolean);
	const dpr = window.devicePixelRatio || 1;
	const canvas = document.createElement("canvas");
	canvas.dataset.caConfetti = "";
	canvas.setAttribute("aria-hidden", "true");
	canvas.width = Math.round(innerWidth * dpr);
	canvas.height = Math.round(innerHeight * dpr);
	Object.assign(canvas.style, {
		position: "fixed",
		inset: "0",
		width: "100%",
		height: "100%",
		pointerEvents: "none",
		zIndex: "var(--ca-z-tooltip)",
	});
	document.body.append(canvas);
	const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
	ctx.scale(dpr, dpr);

	const half = (o.spread / 2) * (Math.PI / 180);
	const parts: Particle[] = Array.from({ length: o.particles }, (_, i) => {
		const angle = -Math.PI / 2 + (Math.random() * 2 - 1) * half;
		const speed = 420 + Math.random() * 520;
		return {
			x: o.origin.x * innerWidth,
			y: o.origin.y * innerHeight,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed,
			size: 6 + Math.random() * 6,
			spin: Math.random() * Math.PI,
			turn: (Math.random() * 2 - 1) * 10,
			color: colors[i % colors.length] ?? "currentColor",
		};
	});

	let raf = 0;
	let t0: number | undefined;
	let prev = 0;
	let finish!: () => void;
	const done = new Promise<void>((r) => (finish = r));
	const end = () => {
		cancelAnimationFrame(raf);
		canvas.remove();
		finish();
	};
	const tick = (now: number) => {
		t0 ??= now;
		const t = now - t0;
		if (t >= DURATION) return end();
		const dt = Math.min(0.05, (t - prev) / 1000);
		prev = t;
		ctx.clearRect(0, 0, innerWidth, innerHeight);
		const fade = Math.min(1, (DURATION - t) / 600);
		for (const p of parts) {
			p.vy += GRAVITY * dt;
			p.vx *= 1 - 0.9 * dt;
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.spin += p.turn * dt;
			ctx.save();
			ctx.globalAlpha = fade;
			ctx.fillStyle = p.color;
			ctx.translate(p.x, p.y);
			ctx.rotate(p.spin);
			ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
			ctx.restore();
		}
		raf = requestAnimationFrame(tick);
	};
	raf = requestAnimationFrame(tick);
	return { particles: o.particles, done, cancel: end };
}
