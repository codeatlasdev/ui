/** What an element and its content play: the animation, its effect (one found this way has it) and how its target looks. */
export const playing = (el: HTMLElement) =>
	(el.getAnimations({ subtree: true }) as CSSAnimation[]).map((a) => {
		const effect = a.effect as KeyframeEffect;
		const { opacity, transform, height } = getComputedStyle(effect.target as Element);
		return [a, effect, { opacity, transform, height }] as const;
	});
