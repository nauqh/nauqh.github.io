const { test, expect } = require("./portfolio");

test("a tool swaps in its projects without moving the page", async ({ page }) => {
	await page.goto("/");
	const cards = page.locator(".stack__card");
	await expect(cards).toHaveCount(4);
	for (const width of [320, 834, 992, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		for (const [i, tool] of ["LangChain", "Python", "FastAPI", "React"].entries()) {
			const card = cards.nth(i);
			const trigger = card.locator("button", { hasText: tool }).first();
			const { height } = await card.boundingBox();
			await trigger.press("Enter");
			await expect(card.getByRole("heading", { name: `${tool} projects` })).toBeVisible();
			await expect(trigger).toBeHidden();
			expect((await card.boundingBox()).height).toBe(height);
			await page.keyboard.press("Escape");
			await expect(trigger).toBeFocused();
		}
	}
});

test("each topic stands beside its drawing and keeps its text inside", async ({ page }) => {
	await page.goto("/");
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		const topics = await page.locator(".stack__item").evaluateAll((items) => items.map((item) => {
			const card = item.querySelector(".stack__card").getBoundingClientRect();
			const art = item.querySelector(".stack__art").getBoundingClientRect();
			return {
				beside: art.right <= card.left || art.left >= card.right,
				above: art.top < card.top,
				// .main clips, so page overflow never reveals this.
				spill: [...item.querySelectorAll(".stack__card *")].filter((el) => {
					const box = el.getBoundingClientRect();
					return box.right > card.right || box.bottom > card.bottom;
				}).length,
				smallest: Math.min(...[...item.querySelectorAll("button")].map((el) => el.getBoundingClientRect().height)),
			};
		}));
		expect(topics).toHaveLength(4);
		for (const topic of topics) {
			expect(width < 768 ? topic.above : topic.beside).toBe(true);
			expect(topic.spill).toBe(0);
			if (width < 768) expect(topic.smallest).toBeGreaterThanOrEqual(44);
		}
	}
});
