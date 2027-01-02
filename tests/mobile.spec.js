const { test, expect } = require("./portfolio");

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("a tap opens the project on screen, and closing returns to it", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const card = page.locator(".project-card", { hasText: "alfred" });
	await card.locator(".project-card__window").tap();
	const sheet = page.getByRole("dialog", { name: "alfred" });
	await expect(sheet).toBeVisible();
	await sheet.getByRole("button", { name: "Close" }).tap();
	await expect(sheet).toBeHidden();
	await expect(card).toBeInViewport();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("menu jumps leave every title clear of the header", async ({ page }) => {
	await page.goto("/");
	for (const id of ["about", "experience", "building", "work"]) {
		await page.locator("#navMenuBtn").tap();
		await page.locator(`.nav-overlay__link[href="#${id}"]`).tap();
		await expect(page.locator(`#${id}`)).toBeInViewport();
		const title = page.locator(`#${id} :is(.section__title, .building__now)`).first();
		await expect(title).toBeInViewport();
		await expect.poll(() => title.evaluate(el => el.getBoundingClientRect().top - document.querySelector(".nav").getBoundingClientRect().bottom), { message: id }).toBeGreaterThan(0);
	}
});
