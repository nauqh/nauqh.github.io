const { test, expect } = require("./portfolio");

test("a tool swaps in its projects without moving the page", async ({ page }) => {
	await page.goto("/");
	const cards = page.locator(".stack__card");
	await expect(cards).toHaveCount(4);
	await page.evaluate(() => document.fonts.ready);
	for (const [i, tool] of ["Pydantic AI", "Python", "FastAPI", "React"].entries()) {
		const card = cards.nth(i);
		const trigger = card.locator("button", { hasText: tool }).first();
		const { height } = await card.boundingBox();
		await trigger.press("Enter");
		await expect(card.getByRole("heading", { name: `${tool} projects` })).toBeVisible();
		await expect(trigger).toBeHidden();
		expect((await card.boundingBox()).height, tool).toBeCloseTo(height, 0);
		await page.keyboard.press("Escape");
		await expect(trigger).toBeFocused();
	}
	await cards.first().locator("li", { hasText: "Pydantic AI" }).click({ position: { x: 4, y: 4 } });
	await expect(cards.first().getByRole("heading", { name: "Pydantic AI projects" })).toBeVisible();
});
