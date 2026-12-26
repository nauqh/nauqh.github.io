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
		await expect(page.locator("#loading-screen")).toHaveCount(0, { timeout: 500 });
		await page.locator(".desk__computer").click();
		await expect(page.locator(".desk__computer .desk__clock")).toBeVisible();
	});

	test("lands on the hero and can be skipped on reload", async ({ page }) => {
		const loader = page.locator("#loading-screen");
		await page.goto("/", { waitUntil: "commit" });
		await expect(loader).toBeVisible();
		await expect(loader.locator(".boot-meter")).toContainText("100%");
		await expect(loader).toHaveCount(0);
		await expect(page.locator(".desk__computer svg")).toBeVisible();
		await expect(page.locator(".desk__keys")).toHaveCSS("opacity", "1");

		await page.reload({ waitUntil: "commit" });
		await expect(loader).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(loader).toHaveCount(0, { timeout: 1000 });
	});

	test("scrolling during boot keeps the animation and landing in place", async ({ page }) => {
		const loader = page.locator("#loading-screen");
		await page.goto("/", { waitUntil: "commit" });
		await expect(loader).toBeVisible();
		await page.mouse.wheel(0, 500);
		await page.dispatchEvent("body", "touchmove");
		await expect(loader.locator(".boot-meter")).toContainText("100%");
		await expect(loader).toHaveClass(/loading--exit/);
		await page.mouse.wheel(0, 500);
		await expect(loader).toHaveCount(0);
		expect(await page.evaluate(() => scrollY)).toBe(0);
		await page.mouse.wheel(0, 500);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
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
