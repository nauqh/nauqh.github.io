const { test, expect } = require("./portfolio");

test.skip(process.platform !== "win32", "Hero baselines use Windows Chromium rendering");

for (const [width, height] of [[390, 844], [834, 1112], [1440, 900]]) {
	test(`hero at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await page.goto("/");
		await page.addStyleTag({ content: ".deck { display: none !important; }" });
		await page.evaluate(() => document.fonts.ready);
		await expect(page.locator(".home__data")).toHaveScreenshot(`hero-${width}.png`, {
			animations: "disabled",
			maxDiffPixelRatio: 0.001,
		});
	});
}
