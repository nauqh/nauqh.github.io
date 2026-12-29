const { test, expect } = require("./portfolio");

test.use({ viewport: { width: 1280, height: 680 }, reducedMotion: "no-preference" });

test.beforeEach(async ({ page }) => {
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
});

test("closing a project before it has finished opening leaves the page usable", async ({ page }) => {
	const card = page.locator(".project-card").first();
	await card.scrollIntoViewIfNeeded();
	await card.focus();
	await card.evaluate((el) => {
		el.click();
		document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
	});
	await expect(page.locator("#project-drawer")).toHaveJSProperty("inert", true);
	await expect(page.locator("html")).not.toHaveClass(/is-turning/);
	await expect(page.locator("main")).toHaveJSProperty("inert", false);
	await expect(card).toBeFocused();
});

test("nothing stays hidden after scrolling past it", async ({ page }) => {
	await page.evaluate(async () => {
		const frame = () => new Promise(requestAnimationFrame);
		for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
			lenis.scrollTo(y, { immediate: true });
			for (let i = 0; i < 4; i++) await frame();
		}
	});
	await expect(page.locator("[data-reveal]:not(.revealed)")).toHaveCount(0);
	await expect(page.locator('[data-play=""]')).toHaveCount(0);
});

test("the paper plane stays on the end of its string", async ({ page }) => {
	const path = await page.evaluate(async () => {
		const frame = () => new Promise(requestAnimationFrame);
		const flights = [...document.querySelectorAll(".flight")];
		const landing = document.querySelector(".stack__art").getBoundingClientRect().bottom;
		const seen = [];
		for (let y = 0; y < landing; y += innerHeight / 10) {
			lenis.scrollTo(y, { immediate: true });
			for (let i = 0; i < 2; i++) await frame();
			seen.push(flights.map((flight) => {
				const [string, plane] = flight.children;
				const drawn = 1 - parseFloat(string.computedStyleMap().get("stroke-dashoffset"));
				const at = string.getPointAtLength(drawn * string.getTotalLength()).matrixTransform(string.getScreenCTM());
				const { left, right, top, bottom, width } = plane.getBoundingClientRect();
				return { drawn, width, off: Math.max(left - at.x, at.x - right, top - at.y, at.y - bottom) };
			}));
		}
		return seen;
	});
	expect(path[0].map(({ drawn, width }) => [drawn, width])).toEqual([[0, 0], [0, 0]]);
	expect(path.at(-1).map(({ drawn }) => drawn)).toEqual([1, 1]);
	for (const flight of [0, 1]) {
		const flying = path.map((both) => both[flight]).filter(({ width }) => width > 1);
		expect(flying.length).toBeGreaterThan(2);
		expect(Math.max(...flying.map(({ off }) => off))).toBeLessThan(1);
	}
});

test("the rail holds once the passes hang from it", async ({ page }) => {
	const railAt = (share) => page.evaluate(async (share) => {
		const roles = document.querySelector(".roles");
		lenis.scrollTo(scrollY + roles.getBoundingClientRect().top - innerHeight * share, { immediate: true });
		for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
		return getComputedStyle(roles, "::before").scale;
	}, share);
	expect(await railAt(0.9)).not.toBe("none");
	await railAt(0.2);
	await expect(page.locator('.roles > [data-play="on"]')).not.toHaveCount(0);
	expect(await railAt(0.9)).toBe("none");
});
