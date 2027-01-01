const { test, expect } = require("./portfolio");

test("reduced motion goes directly to the interactive hero", async ({ page }) => {
	await page.goto("/");
	await expect(page.locator("#loading-screen")).toHaveCount(0);
	await expect(page.locator(".desk__keys")).toHaveCSS("opacity", "1");
});

test.describe("boot sequence", () => {
	test.use({ reducedMotion: "no-preference" });

	test("a missing boot stylesheet leaves the hero usable", async ({ page }) => {
		await page.route("**/assets/css/boot.css", route => route.abort());
		await page.goto("/");
		await expect(page.locator("#loading-screen")).toHaveCount(0);
		await page.locator(".desk__computer").click();
		await expect(page.locator(".desk__computer .desk__clock")).toBeVisible();
	});

	test("starts before the fonts and icons from other servers arrive", async ({ page }) => {
		let answer;
		const held = new Promise(resolve => { answer = resolve; });
		await page.route("https://fonts.googleapis.com/**", async route => { await held; await route.fallback(); });
		await page.goto("/", { waitUntil: "commit" });
		await expect(page.locator("#loading-screen")).toBeVisible();
		const count = page.locator(".loading__count");
		await expect(count).toHaveText("25%");
		answer();
		// It leaves after 2.5 seconds at the latest, so a slow computer may never show 100%.
		await expect(page.locator("#loading-screen")).toHaveCount(0, { timeout: 8000 });
	});

	test("the name fits a narrow screen and the prompt leaves with the intro", async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 568 });
		await page.goto("/", { waitUntil: "commit" });
		const loader = page.locator("#loading-screen");
		const name = loader.locator(".loading__name");
		await expect(name).toHaveCount(2);
		await expect(name.first()).toBeInViewport({ ratio: 1 });
		await expect(name.last()).toBeInViewport({ ratio: 1 });
		await expect(loader.locator(".desk__prompt")).toBeVisible();
		await loader.click();
		await expect(loader).toHaveCount(0, { timeout: 1000 });
		await expect(page.locator(".desk__computer .desk__prompt")).toBeHidden();
	});

	test("the sheet folds onto the blue side of the computer", async ({ page }) => {
		await page.addInitScript(() => {
			const remove = Element.prototype.remove;
			Element.prototype.remove = function () {
				if (this.id === "loading-screen") window.lastSheet = this.style.clipPath;
				remove.call(this);
			};
		});
		await page.goto("/");
		await expect(page.locator("#loading-screen")).toHaveCount(0, { timeout: 8000 });
		const off = await page.evaluate(() => {
			const corners = window.lastSheet.match(/-?[\d.]+/g).map(Number);
			const side = document.querySelector(".desk__computer .desk__case path:nth-child(2)").getBoundingClientRect();
			const xs = corners.filter((_, i) => i % 2 === 0);
			const ys = corners.filter((_, i) => i % 2);
			return Math.max(Math.abs(Math.max(...xs) - side.right), Math.abs(Math.min(...ys) - side.top), Math.abs(Math.max(...ys) - side.bottom));
		});
		expect(off).toBeLessThan(8);
	});

	test("lands on the hero and can be skipped on reload", async ({ page }) => {
		const loader = page.locator("#loading-screen");
		await page.goto("/", { waitUntil: "commit" });
		await expect(loader).toBeVisible();
		await page.mouse.wheel(0, 500);
		await expect(loader).toHaveCount(0, { timeout: 8000 });
		await expect(page.locator(".desk__computer svg")).toBeVisible();
		await expect(page.locator(".desk__keys")).toHaveCSS("opacity", "1");
		expect(await page.evaluate(() => scrollY)).toBe(0);

		await page.reload({ waitUntil: "commit" });
		await expect(loader).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(loader).toHaveCount(0, { timeout: 1000 });
	});

	test("a mid-page reload preserves the reading position", async ({ page }) => {
		await page.goto("/");
		await page.keyboard.press("Escape");
		await page.evaluate(() => window.scrollTo({ top: innerHeight * 2, behavior: "instant" }));
		await expect(page.locator("#home")).not.toBeInViewport();
		const before = await page.evaluate(() => scrollY);

		await page.reload({ waitUntil: "commit" });
		await expect(page.locator("#loading-screen")).toBeVisible();
		await expect(page.locator("#loading-screen")).toHaveCount(0, { timeout: 8000 });
		await expect(page.locator("#home")).not.toBeInViewport();
		expect(Math.abs(await page.evaluate(() => scrollY) - before)).toBeLessThan(10);
	});
});
