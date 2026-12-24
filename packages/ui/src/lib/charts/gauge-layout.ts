// Where a gauge puts its arc, needle and words in a box of `width` x `height` pixels. ECharts places the words of a
// gauge at a share of its radius but draws them at a fixed size, so in a small box the value sat on the needle and on
// the label: here everything is derived from the box.

export interface GaugeLayout {
	/** Centre of the arc from the top of the box. */
	cy: number;
	radius: number;
	/** Width of the arc. */
	track: number;
	needle: boolean;
	valueSize: number;
	labelSize: number;
	/** Middle of each line, from the centre. */
	valueY: number;
	labelY: number;
	/** Room for the label before it is cut with an ellipsis. */
	labelWidth: number;
}

const PAD = 2;
const GAP = 4;
/** Width of a digit as a share of the font size. */
const DIGIT = 0.6;
/** How far the arc and the needle reach under the centre, per pixel sideways or of radius: 20 degrees. */
const SIN = 0.342;
const TAN = 0.364;
/** Under this radius there is no room for the value below the needle. */
const NEEDLE_FROM = 80;

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const trackOf = (radius: number) => clamp(radius * 0.17, 6, 20);

export function gaugeLayout(
	width: number,
	height: number,
	{ ring, chars, label }: { ring: boolean; chars: number; label: boolean }
): GaugeLayout {
	const across = width / 2 - PAD;
	const room = height - 2 * PAD;
	const half = (chars * DIGIT) / 2;
	if (ring) {
		const radius = Math.max(0, Math.min(across, room / 2));
		const track = clamp(radius * 0.1, 4, 14);
		const inner = radius - track;
		const valueSize = Math.min(clamp(radius * 0.42, 14, 48), inner / Math.hypot(half, 0.5));
		const labelSize = 11;
		const valueY = label ? -(labelSize / 2 + GAP / 2) : 0;
		return {
			cy: height / 2,
			radius,
			track,
			needle: false,
			valueSize,
			labelSize,
			valueY,
			labelY: valueY + valueSize / 2 + GAP + labelSize / 2,
			labelWidth: inner * 1.5,
		};
	}
	const place = (radius: number, valueSize: number, labelSize: number, valueY: number) => {
		const labelY = valueY + valueSize / 2 + GAP + labelSize / 2;
		const words = label ? labelY + labelSize / 2 : valueY + valueSize / 2;
		return { labelY, below: Math.max(radius * SIN, words) };
	};
	const fits = (radius: number, size: number) => Math.min(size, (radius - trackOf(radius)) / half);

	// With the needle: hub, then the value under the needle's lowest swing, then the label.
	let valueSize = clamp(height * 0.1, 18, 36);
	const clear = () => Math.max(8, half * valueSize * TAN + 3);
	// The arc holds the words under its centre, or its own ends when those reach lower.
	const under = place(0, valueSize, 12, clear() + valueSize / 2).below;
	let radius = Math.max(0, Math.min(across, room / (1 + SIN), room - under));
	const needle = radius >= NEEDLE_FROM;
	const labelSize = needle ? 12 : 11;
	let valueY: number;
	if (needle) {
		valueSize = fits(radius, valueSize);
		valueY = clear() + valueSize / 2;
	} else {
		// Without it, the value stands inside the arc.
		radius = Math.max(0, Math.min(across, room / (1 + SIN)));
		valueSize = fits(radius, clamp(radius * 0.4, 14, 32));
		valueY = -radius * 0.12;
		radius = Math.min(radius, room - place(0, valueSize, labelSize, valueY).below);
	}
	const { labelY, below } = place(radius, valueSize, labelSize, valueY);
	return {
		cy: (height - radius - below) / 2 + radius,
		radius,
		track: trackOf(radius),
		needle,
		valueSize,
		labelSize,
		valueY,
		labelY,
		labelWidth: needle ? width : (radius - trackOf(radius)) * 1.8,
	};
}
