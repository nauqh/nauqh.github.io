const { test, expect } = require("./portfolio");

test("Projects keeps the status deck hidden in both scroll directions", async ({ page }) => {
	await page.goto("/#work");
	const deck = page.locator("#deck");
	const work = page.locator("#work");
	await expect(work).toBeInViewport();
	await expect(deck).toBeHidden();

	for (const edge of ["end", "start"]) {
		await work.evaluate((section, edge) => {
			const box = section.getBoundingClientRect();
			window.scrollBy(0, edge === "end" ? box.bottom - 40 : box.top - innerHeight + 40);
		}, edge);
		await expect(work).toBeInViewport();
		await expect(deck).toBeHidden();
	}

	await page.evaluate(() => window.scrollTo(0, 0));
	await expect(deck).toBeVisible();
});
