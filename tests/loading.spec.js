const { test, expect } = require("./portfolio");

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
});
