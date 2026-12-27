const { test, expect } = require("./portfolio");

for (const width of [390, 1440]) {
	test(`menu restores focus when dismissed at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/");
		const trigger = page.getByRole("button", { name: "Open menu", includeHidden: true });
		const menu = page.getByRole("dialog", { name: "Menu" });
		await trigger.click();
		await expect(menu).toHaveJSProperty("inert", false);
		await menu.getByRole("button", { name: "Close menu" }).click({ trial: true });
		await expect(menu.locator(":focus")).toHaveCount(1);
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await page.keyboard.press("Escape");
		// A clipped overlay still has a bounding box, even when closed.
		await expect(menu).toHaveJSProperty("inert", true);
		await expect(menu).toHaveCSS("pointer-events", "none");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(trigger).toBeFocused();
		await trigger.click({ trial: true });
	});
}

test("keyboard focus brings back a header that scrolled away", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/");
	const header = page.locator("#header");
	await page.mouse.wheel(0, 700);
	await page.mouse.wheel(0, 700);
	await expect(header).not.toBeInViewport();
	await page.keyboard.press("Tab");
	await expect(header.locator(":focus-visible")).toBeInViewport();
});

test("a glide that settles between two pixels leaves the nav as it was", async ({ page }) => {
	await page.goto("/");
	// Lenis only glides with motion on.
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const header = page.locator("#header");
	const glide = (to) => page.evaluate((to) => new Promise((onComplete) => lenis.scrollTo(to, { duration: 0.3, onComplete })), to);
	await glide(1200.4);
	await expect(header).toHaveClass(/header--hidden/);
	await glide(999.6);
	await expect(header).not.toHaveClass(/header--hidden/);
});
