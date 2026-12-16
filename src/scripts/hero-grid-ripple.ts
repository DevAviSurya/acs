// Ported from ConnectedHero-hover.astro's grid-floor + mouse-ripple
// sub-system (an unused draft hero with a hand-rolled pseudo-3D canvas
// scene). The static grid, its click-triggered wave ripple, and a continuous
// mouse-follow ripple (nk.studio-style — the grid trails the cursor as it
// moves) are reused here; the circuit letter, signal dots, panels,
// connectors, and landing/impact effects are not. An earlier version of this
// file dropped the continuous mouse-follow ripple because it kept this
// module's render loop running on every frame the pointer moved, which was
// expensive enough (gradients recreated every frame) to starve the main
// thread and stall the hero typewriter's timers. That's no longer the
// bottleneck: buildGradients() below now runs only on resize, so the
// per-frame cost is just the grid stroke + two fade composites — the same
// cost a click wave's render loop already pays — so a throttled continuous
// trail (see the 'pointermove' listener and MOUSE_TRAIL_WAVE below) is safe.
// What's left — grid geometry, perspective, spacing, colour/opacity, fade,
// and the click-wave physics/easing — is kept verbatim from the source for
// exact visual and behavioural parity.
export interface GridRippleHandle {
	/** Fires one big ripple on the grid from a point in viewport (client)
	 * coordinates — e.g. a clicked button's center. Same big center-ripple
	 * recipe as the letter hover in ConnectedHero-hover.astro (fixed-radius
	 * envelope + a continuously advancing cosine phase), just self-timed
	 * instead of being driven by an ongoing hover, and placed at the click's
	 * position instead of a fixed point. Bounded to CLICK_WAVE.duration, so
	 * — like the continuous mouse-follow trail below — this can't keep the
	 * render loop running indefinitely once the pointer stops/leaves. */
	triggerWave(clientX: number, clientY: number): void;
	destroy(): void;
	setPaused?(paused: boolean): void;
}

export function initGridRipple(container: HTMLElement, canvas: HTMLCanvasElement, appearance: { theme?: 'light' | 'dark'; immersive?: boolean } = {}): GridRippleHandle {
	const dark = appearance.theme === 'dark';
	const context = canvas.getContext('2d');
	if (!context) return { triggerWave: () => {}, destroy: () => {} };

	type Point = [number, number, number];
	type WaveProfile = { duration: number; radius: number; frequency: number; peakAmplitude: number; phaseSpeed: number };
	type Wave = WaveProfile & { x: number; z: number; start: number };

	// Same scale as the centerRipple effect on the letter in
	// ConnectedHero-hover.astro: a wide fixed-radius envelope (4.4 world
	// units, versus the mouse ripple's 2.25) modulating a traveling cosine
	// wave (distance * 6 - phase) whose phase keeps advancing for as long as
	// the ripple is active — same 0.004/ms phase speed as the source. Here
	// each click gets its own lifetime instead of running for as long as a
	// hover lasts: amplitude rises and falls smoothly (a sine envelope) over
	// its duration while its phase keeps advancing throughout.
	const CLICK_WAVE: WaveProfile = {
		duration: 2400,
		radius: 5.5,
		frequency: 6,
		peakAmplitude: 0.16,
		phaseSpeed: 0.0026,
	};

	// A continuous shake driven by pointer movement over the hero (added on a
	// throttled 'pointermove', below) — same wave physics as the click pulse
	// above, but with a radius far larger than the grid's own extent so
	// softBend's distance falloff never engages: the envelope stays ~1
	// everywhere, so each wave displaces the whole mesh at once instead of
	// just the area near the cursor (nk.studio's grid shakes as a whole when
	// you move the mouse, not just where it's hovering). Amplitude is kept
	// low since these overlap across the entire grid rather than fading out
	// with distance like the click pulse does.
	const MOUSE_TRAIL_WAVE: WaveProfile = {
		duration: 900,
		radius: 40,
		frequency: 5,
		peakAmplitude: 0.035,
		phaseSpeed: 0.006,
	};
	const MOUSE_TRAIL_THROTTLE_MS = 70;

	const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
	const target = { x: 0, y: 0, ripple: 0 };
	const view = { ...target };
	let waves: Wave[] = [];

	let width = 0;
	let height = 0;
	let frame = 0;
	let lastTime = 0;
	let currentTime = 0;
	let visible = true;
	let paused = false;
	let ambientTime = 0;

	// Hoisted out of render(): these three gradients depend only on
	// width/height (via centerX/centerY/unit below), never on the mouse or
	// ripple state, so recreating them on every animation frame — as the
	// original ConnectedHero-hover draft did — was pure waste. Canvas
	// gradient creation plus the two full-canvas destination-out composite
	// fills are the most expensive part of this draw; doing that work once
	// per resize instead of once per frame is what keeps continuous
	// mouse-follow redraws (every frame while the pointer moves over the
	// hero) from stealing enough main-thread time to stall the hero
	// typewriter's setTimeout-driven cadence.
	let unit = 0;
	let centerX = 0;
	let centerY = 0;
	let floorGradient: CanvasGradient | null = null;
	let edgeFadeGradient: CanvasGradient | null = null;
	let verticalFadeGradient: CanvasGradient | null = null;

	const buildGradients = () => {
		unit = Math.min(height * (appearance.immersive ? 0.112 : 0.126), width * (appearance.immersive ? 0.052 : 0.087));
		const stacked = width < 760;
		centerX = width * (stacked ? 0.48 : 0.5);
		centerY = height * (appearance.immersive ? (stacked ? 0.70 : 0.61) : (stacked ? 0.52 : 0.51));

		const floor = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, width * (appearance.immersive ? 0.48 : 0.63));
		floor.addColorStop(0, dark ? 'rgba(235, 235, 235, .26)' : 'rgba(72, 72, 72, .18)');
		floor.addColorStop(0.49, dark ? 'rgba(235, 235, 235, .15)' : 'rgba(72, 72, 72, .12)');
		floor.addColorStop(0.78, dark ? 'rgba(235, 235, 235, .06)' : 'rgba(72, 72, 72, .07)');
		floor.addColorStop(1, dark ? 'rgba(235, 235, 235, 0)' : 'rgba(72, 72, 72, 0)');
		floorGradient = floor;

		const edgeFade = context.createLinearGradient(0, 0, width, 0);
		edgeFade.addColorStop(0.006, 'rgba(0, 0, 0, 1)');
		edgeFade.addColorStop(0.055, 'rgba(0, 0, 0, .72)');
		edgeFade.addColorStop(0.16, 'rgba(0, 0, 0, 0)');
		edgeFade.addColorStop(0.84, 'rgba(0, 0, 0, 0)');
		edgeFade.addColorStop(0.945, 'rgba(0, 0, 0, .72)');
		edgeFade.addColorStop(0.994, 'rgba(0, 0, 0, 1)');
		edgeFadeGradient = edgeFade;

		const verticalFade = context.createLinearGradient(0, 0, 0, height);
		verticalFade.addColorStop(0.08, 'rgba(0, 0, 0, 1)');
		verticalFade.addColorStop(0.43, 'rgba(0, 0, 0, 0)');
		verticalFade.addColorStop(0.8, 'rgba(0, 0, 0, 0)');
		verticalFade.addColorStop(0.94, 'rgba(0, 0, 0, .6)');
		verticalFade.addColorStop(1, 'rgba(0, 0, 0, 1)');
		verticalFadeGradient = verticalFade;
	};

	const render = () => {
		if (!width || !height || !floorGradient || !edgeFadeGradient || !verticalFadeGradient) return;
		context.clearRect(0, 0, width, height);

		const yaw = -Math.PI / 4 + view.x * 0.063;
		const pitch = 0.55 + view.y * 0.038;
		const sinYaw = Math.sin(yaw);
		const cosYaw = Math.cos(yaw);
		const sinPitch = Math.sin(pitch);
		const cosPitch = Math.cos(pitch);

		const project = ([x, y, z]: Point): Point => {
			const horizontal = x * cosYaw + z * sinYaw;
			const forward = z * cosYaw - x * sinYaw;
			const vertical = y * cosPitch - forward * sinPitch;
			const depth = y * sinPitch + forward * cosPitch;
			return [centerX + horizontal * unit, centerY - vertical * unit, depth];
		};

		const softBend = (distance: number, span: number) => {
			const progress = Math.min(1, Math.max(0, distance / span));
			return progress * progress * (3 - 2 * progress);
		};

		const gridPoint = (x: number, z: number): Point => {
			// The center stays level while the outer mesh rises and falls gently.
			const shoulder = softBend(Math.abs(x) - 4.6, 4.5);
			const back = softBend(-z - 3.65, 5.2);
			const front = softBend(z - 4.12, 4.4);
			const rearCorner = softBend(-x - 2.1, 3.6) * softBend(-z - 1.35, 2.75);
			const nearCorner = softBend(-x - 2.84, 3.7) * softBend(z - 1.63, 3.2);
			let y = 0.96 * back - 0.66 * shoulder - 0.46 * front + 0.86 * rearCorner - 0.78 * nearCorner;
			if (appearance.immersive) {
                const t = ambientTime * 0.00028;
                y += 0.68 * Math.sin(x * 0.48 + z * 0.29 + t)
                   + 0.39 * Math.cos(z * 0.75 - x * 0.22 - t * 0.83)
                   + 0.23 * Math.sin(x * 0.9 - z * 0.55 + t * 1.2);
            }
            for (const wave of waves) {
				const elapsed = currentTime - wave.start;
				if (elapsed < 0 || elapsed > wave.duration) continue;
				const amplitude = wave.peakAmplitude * Math.sin(Math.PI * (elapsed / wave.duration));
				const distance = Math.hypot(x - wave.x, z - wave.z);
				const envelope = 1 - softBend(distance, wave.radius);
				const phase = elapsed * wave.phaseSpeed;
				y += amplitude * envelope * Math.cos(distance * wave.frequency - phase);
			}
			return project([x, y, z]);
		};

		// Sampling step/line count: halved from the original 0.2-unit step and
		// 64-cell half-width (a ~3x cut in path points) — this grid redraws on
		// every animation frame while the pointer moves, and stroking a path
		// with tens of thousands of segments every frame was heavy enough to
		// starve the main thread and stall the hero typewriter's timers. At
		// this density the floor still reads as a continuous grid; only the
		// line count is coarser.
		const traceGrid = (fixed: number, across: boolean) => {
			for (let i = 0; i <= 50; i++) {
				const coordinate = -10 + i * 0.4;
				const [x, y] = across ? gridPoint(coordinate, fixed) : gridPoint(fixed, coordinate);
				if (i === 0) context.moveTo(x, y);
				else context.lineTo(x, y);
			}
		};

		context.lineCap = 'butt';
		context.strokeStyle = floorGradient;
		context.lineWidth = appearance.immersive ? 0.48 : 0.7;
		context.beginPath();
		const halfCells = appearance.immersive ? (width < 760 ? 52 : 78) : 60;
		for (let line = -halfCells; line <= halfCells; line++) {
			const coordinate = (line * 10) / halfCells;
			traceGrid(coordinate, true);
			traceGrid(coordinate, false);
		}
		context.stroke();

		// Fade the floor at the canvas edges, same as the source.
		context.save();
		context.globalCompositeOperation = 'destination-out';
		context.fillStyle = edgeFadeGradient;
		context.fillRect(0, 0, width, height);
		context.fillStyle = verticalFadeGradient;
		context.fillRect(0, 0, width, height);
		context.restore();
	};

	const queue = () => {
		if (!frame && visible && !document.hidden && !paused && !motion.matches) frame = requestAnimationFrame(animate);
	};

	// Caps the actual canvas redraw (the expensive part) at ~30fps while the
	// pointer keeps this loop running continuously — the ripple motion is
	// slow/subtle enough that this is visually seamless, and it halves the
	// main-thread time this effect competes for against the hero
	// typewriter's timers during sustained mouse movement.
	const RENDER_INTERVAL_MS = 32;
	let lastRenderTime = -Infinity;

	const animate = (time: number) => {
		frame = 0;
		const frameElapsed = lastTime ? time - lastTime : 16;
		const elapsed = Math.min(frameElapsed, 48);
		lastTime = time;
		currentTime = time;
		if (appearance.immersive) ambientTime += elapsed;

		waves = waves.filter((wave) => time - wave.start < wave.duration);

		const blend = 1 - Math.exp(-elapsed / 290);
		const moving = view.x !== target.x || view.y !== target.y || view.ripple !== target.ripple;
		view.x += (target.x - view.x) * blend;
		view.y += (target.y - view.y) * blend;
		view.ripple += (target.ripple - view.ripple) * blend;
		const remaining =
			Math.abs(target.x - view.x) + Math.abs(target.y - view.y) + Math.abs(target.ripple - view.ripple);
		if (remaining <= 0.001) Object.assign(view, target);

		const stillActive = moving || waves.length > 0 || !!appearance.immersive;
		// Always draw the final settle frame (stillActive just went false) so
		// the view doesn't visibly stop short of its target.
		if (!stillActive || time - lastRenderTime >= RENDER_INTERVAL_MS) {
			render();
			lastRenderTime = time;
		}

		if (stillActive) queue();
		else lastTime = 0;
	};

	const resize = () => {
		const bounds = container.getBoundingClientRect();
		width = bounds.width;
		height = bounds.height;
		const density = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.max(1, Math.round(width * density));
		canvas.height = Math.max(1, Math.round(height * density));
		context.setTransform(density, 0, 0, density, 0, 0);
		buildGradients();
		render();
	};

	// Inverse of the floor projection in render() (same formulas as the
	// pointerX/pointerZ derivation there), parametrized by an arbitrary
	// normalized screen point instead of the live pointer position, so a
	// one-off trigger point (e.g. a clicked button, not the mouse) can be
	// placed on the grid under the current camera orientation.
	const toWorld = (normalizedX: number, normalizedY: number): [number, number] => {
		const yaw = -Math.PI / 4 + view.x * 0.063;
		const pitch = 0.55 + view.y * 0.038;
		const stacked = width < 760;
		const centerX = width * (stacked ? 0.48 : 0.5);
		const centerY = height * (appearance.immersive ? (stacked ? 0.70 : 0.61) : (stacked ? 0.52 : 0.51));
		const unit = Math.min(height * (appearance.immersive ? 0.112 : 0.126), width * (appearance.immersive ? 0.052 : 0.087));
		const across = (((normalizedX + 1) * width) / 2 - centerX) / unit;
		const depth = (((normalizedY + 1) * height) / 2 - centerY) / (unit * Math.sin(pitch));
		const x = across * Math.cos(yaw) - depth * Math.sin(yaw);
		const z = across * Math.sin(yaw) + depth * Math.cos(yaw);
		return [x, z];
	};

	const triggerWave = (clientX: number, clientY: number) => {
		if (paused || motion.matches || !width || !height) return;
		const rect = container.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		const normalizedX = (2 * (clientX - rect.left)) / rect.width - 1;
		const normalizedY = (2 * (clientY - rect.top)) / rect.height - 1;
		const [x, z] = toWorld(normalizedX, normalizedY);
		waves.push({ x, z, start: performance.now(), ...CLICK_WAVE });
		queue();
	};

	const events = new AbortController();
	const options = { signal: events.signal, passive: true };

	// Continuous mouse-follow ripple: a small trailing wave is added at the
	// pointer's current position as it moves over the hero, throttled so a
	// fast swipe across the grid doesn't push a wave per pixel. Each trail
	// wave is short-lived (MOUSE_TRAIL_WAVE.duration), so the effect — and
	// this render loop — stops on its own shortly after the pointer leaves
	// or stops moving, same self-cleaning behavior as a click wave.
	let lastTrailTime = -Infinity;

	container.addEventListener(
		'pointermove',
		(event) => {
			if (paused || motion.matches || !width || !height) return;
			const now = performance.now();
			if (now - lastTrailTime < MOUSE_TRAIL_THROTTLE_MS) return;
			lastTrailTime = now;
			const rect = container.getBoundingClientRect();
			if (!rect.width || !rect.height) return;
			const normalizedX = (2 * (event.clientX - rect.left)) / rect.width - 1;
			const normalizedY = (2 * (event.clientY - rect.top)) / rect.height - 1;
			const [x, z] = toWorld(normalizedX, normalizedY);
			waves.push({ x, z, start: now, ...MOUSE_TRAIL_WAVE });
			queue();
		},
		options,
	);

	motion.addEventListener(
		'change',
		() => {
			if (!motion.matches) {
				queue();
				return;
			}
			cancelAnimationFrame(frame);
			frame = 0;
			lastTime = 0;
			waves = [];
			Object.assign(target, { x: 0, y: 0, ripple: 0 });
			Object.assign(view, target);
			render();
		},
		options,
	);

	const resizeObserver = new ResizeObserver(resize);
	resizeObserver.observe(container);

	const intersectionObserver = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		if (visible) {
			queue();
		} else {
			cancelAnimationFrame(frame);
			frame = 0;
			lastTime = 0;
		}
	});
	intersectionObserver.observe(container);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
        else queue();
    }, options);
    resize();
    if (appearance.immersive) queue();

    return {
        setPaused: (value: boolean) => {
            paused = value;
            if (paused) { cancelAnimationFrame(frame); frame = 0; lastTime = 0; waves = []; render(); }
            else queue();
        },
		triggerWave,
		destroy: () => {
			resizeObserver.disconnect();
			intersectionObserver.disconnect();
			events.abort();
			cancelAnimationFrame(frame);
		},
	};
}
