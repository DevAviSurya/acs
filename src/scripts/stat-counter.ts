// Animates every [data-stat-value] element from 0 up to its target once it
// scrolls into view. Shared by sections with a stat row (e.g. home/Intro,
// about/AboutStats) so the behavior stays identical across pages.
export function initStatCounters(root: ParentNode = document): void {
	const statEls = root.querySelectorAll<HTMLElement>('[data-stat-value]');
	const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const animateValue = (el: HTMLElement, target: number) => {
		const duration = 900;
		const startTime = performance.now();
		const tick = (now: number) => {
			const t = Math.min(1, (now - startTime) / duration);
			const eased = 1 - (1 - t) ** 3;
			el.textContent = Math.round(target * eased).toLocaleString('en-US');
			if (t < 1) window.requestAnimationFrame(tick);
		};
		window.requestAnimationFrame(tick);
	};

	if (prefersReducedMotion || !('IntersectionObserver' in window)) return;

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;
				const el = entry.target as HTMLElement;
				const target = Number(el.dataset.statValue ?? el.textContent ?? '0');
				el.textContent = '0';
				animateValue(el, target);
				observer.unobserve(el);
			}
		},
		{ threshold: 0.4 },
	);
	for (const el of statEls) observer.observe(el);
}
