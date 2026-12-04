/** Synthetic native renderer benchmark: bun scripts/bench-image-scroll.ts */
import { NativeImage, ImageRenderable, ScrollBoxRenderable } from "@opentui/core";
import { createTestRenderer, setRendererCapabilities } from "@opentui/core/testing";

const width = 3000, height = 2000;
const rgba = new Uint8Array(width * height * 4);
let seed = 123456;
for (let i = 0; i < rgba.length; i += 4) {
	seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
	rgba[i] = seed >>> 24;
	rgba[i + 1] = seed >>> 16;
	rgba[i + 2] = seed >>> 8;
	rgba[i + 3] = 255;
}

const full = NativeImage.fromRgba(rgba, width, height);
const small = full.resize({ width: 216, height: 144, kernel: "area" });
try {
	// Sixel requires reported pixel resolution, which this harness does not provide.
	for (const protocol of ["blocks", "kitty"] as const) {
		for (const [label, source] of [
			["full", full], ["small", small], ["full", full], ["small", small],
		] as const) {
			const setup = await createTestRenderer({ width: 100, height: 32, nativeSceneVerify: false });
			try {
				setRendererCapabilities(setup.renderer, {
					kitty_graphics: protocol === "kitty", sixel: false,
				});
				const scroll = new ScrollBoxRenderable(setup.renderer, {
					id: "scroll", width: 100, height: 32, scrollY: true, viewportCulling: true,
				});
				setup.renderer.root.add(scroll);
				const images = [];
				for (let i = 0; i < 12; i++) {
					const image = new ImageRenderable(setup.renderer, {
						id: "img" + i, width: 27, height: 9, source, protocol, fit: "fit", flexShrink: 0,
					});
					scroll.add(image);
					images.push(image);
				}
				await Promise.all(images.map((image) => image.loadPromise));
				await setup.renderOnce();
				const times: number[] = [];
				for (let i = 0; i < 100; i++) {
					const start = performance.now();
					scroll.scrollTo(i % 70);
					await setup.renderOnce();
					times.push(performance.now() - start);
				}
				times.sort((a, b) => a - b);
				console.log(JSON.stringify({
					protocol, label, effective: images[0]?.effectiveProtocol,
					mean: times.reduce((a, b) => a + b) / times.length,
					p50: times[50], p95: times[95],
				}));
			} finally { await setup.dispose(); }
		}
	}
} finally { small.dispose(); full.dispose(); }
