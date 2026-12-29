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
