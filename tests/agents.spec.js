const { test, expect } = require("./portfolio");

const hold = (section, share) => section.evaluate((el, share) => {
	const { top, height } = el.getBoundingClientRect();
	const held = height - parseFloat(getComputedStyle(el).paddingBottom) - el.firstElementChild.offsetHeight;
	lenis.scrollTo(scrollY + top + held * share, { immediate: true });
}, share);

test("scrolling through the team workflow reveals the guide", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const section = page.locator("#agents");
	for (const [share, title] of [[0.05, "Split the work"], [0.3, "Set up workers"], [0.55, "Write the briefs"], [0.85, "Review & merge"]]) {
		await hold(section, share);
		await expect(section.locator(".is-now h3")).toHaveText(title);
	}
	await expect(section.getByRole("link", { name: "read the guide" })).toHaveCSS("opacity", "1");
});

test("with reduced motion all steps are readable and the guide links back", async ({ page }) => {
	await page.goto("/#agents");
	const steps = page.locator(".agents__step");
	await expect(steps).toHaveCount(4);
	for (const step of await steps.all()) await expect(step).toHaveCSS("opacity", "1");
	await expect(page.getByRole("link", { name: "copy my AGENTS.md" })).toHaveAttribute("href", "agents-md.html");
	await page.getByRole("link", { name: "read the guide" }).press("Enter");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("agent teams");
	await page.getByRole("navigation", { name: "Guide" }).getByText("Back to portfolio").click();
	await expect(page.locator("#agents h2")).toBeInViewport();
});

test("each worker's name stands on its own thread, clear of the balls", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const section = page.locator("#agents");
	for (const [width, height] of [[1280, 680], [1024, 768], [768, 1024], [390, 844]]) {
		await page.setViewportSize({ width, height });
		await hold(section, 0.3);
		await expect.poll(() => section.evaluate((el) => {
			const canvas = el.querySelector("canvas");
			const { left, top, width } = canvas.getBoundingClientRect();
			const scale = canvas.width / width;
			const inked = (x, y, w, h) => {
				const { data } = canvas.getContext("2d").getImageData((x - left) * scale, (y - top) * scale, w * scale, h * scale);
				return data.some((value, i) => i % 4 === 3 && value > 128 && data[i - 3] < 80);
			};
			return [...el.querySelectorAll(".agents__branches b")].map((name) => {
				const box = name.getBoundingClientRect();
				return { crossed: inked(box.x, box.y, box.width, box.height), thread: [box.left, box.right - 2].map((x) => inked(x, box.bottom, 2, 12)) };
			});
		}), `the names at ${width}px`).toEqual(Array(3).fill({ crossed: false, thread: [true, true] }));
	}
});

for (const [width, height] of [[1280, 680], [390, 844]]) {
	test(`every step ends on its own drawing, inside the column at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto("/");
		await page.keyboard.press("Escape");
		await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
		const section = page.locator("#agents");
		const drawings = new Set();
		for (const share of [0.05, 0.3, 0.55, 0.85]) {
			await hold(section, share);
			const { drawing, ink, outside } = await section.locator("canvas").evaluate(async (canvas) => {
				let drawing;
				let before;
				do {
					before = drawing;
					await new Promise((done) => setTimeout(done, 200));
					drawing = canvas.toDataURL();
				} while (drawing !== before);
				const { width, height } = canvas;
				const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
				const bleed = (width - canvas.parentElement.clientWidth) / 2;
				let ink = 0;
				let outside = 0;
				for (let i = 0; i < width * height; i++) {
					if (data[i * 4 + 3] < 128) continue;
					if (data[i * 4] < 80) ink++;
					if (i % width < bleed || i % width >= width - bleed || i < width || i >= width * (height - 1)) outside++;
				}
				return { drawing, ink, outside };
			});
			expect(ink, `ink at ${share}`).toBeGreaterThan(1500);
			expect(outside, `outside the column at ${share}`).toBe(0);
			drawings.add(drawing);
		}
		expect(drawings.size).toBe(4);
	});
}
