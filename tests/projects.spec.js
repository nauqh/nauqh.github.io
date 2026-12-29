const { test, expect } = require("./portfolio");

const names = ["Tierra Chatbot", "T.i.", "fb-agent", "eAssess", "Minuri", "alfred"];

test("the keyboard reaches each project, and closing one returns there", async ({ page }) => {
	await page.goto("/");
	const cards = page.locator(".project-card");
	await expect(cards).toHaveCount(names.length);
	await cards.first().focus();
	for (const [i, name] of names.entries()) {
		if (i) await page.keyboard.press("Tab");
		const card = cards.nth(i);
		await expect(card).toBeFocused();
		await expect(card).toBeInViewport();
		await page.keyboard.press("Enter");
		const sheet = page.getByRole("dialog", { name });
		await expect(sheet.locator(":focus")).toHaveCount(1);
		await expect(sheet.getByText("Made for")).toBeVisible();
		await expect(sheet.getByText("Built with")).toBeVisible();
		await expect(sheet.locator("#drawerLink")).toHaveJSProperty("href", await card.evaluate(link => link.href));
		await sheet.locator("#drawerImg").evaluate(img => img.decode());
		await page.keyboard.press("Escape");
		await expect(sheet).toBeHidden();
		await expect(card).toBeFocused();
	}
	await page.keyboard.press("Tab");
	await expect(page.getByRole("link", { name: "all works here" })).toBeFocused();
});
