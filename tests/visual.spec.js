const { test, expect } = require("./portfolio");

test.skip(process.platform !== "win32", "Hero baselines use Windows Chromium rendering");

for (const [width, height] of [[390, 844], [834, 1112], [1440, 900]]) {
	test(`hero at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await page.clock.setFixedTime(new Date("2026-12-17T03:30:00Z")); // The computer shows what Quan does at 2:30 pm.
		await page.goto("/");
		await page.evaluate(() => document.fonts.ready);
		await expect(page.locator(".home__data")).toHaveScreenshot(`hero-${width}.png`, {
			animations: "disabled",
			maxDiffPixelRatio: 0.001,
		});
	});
}
