const { test, expect } = require("./portfolio");

const jobs = ["Automation Engineer", "Operations Executive", "Operations Lead", "Peer Mentor"];

test("each job shows only its own page, which fills the card", async ({ page }) => {
	await page.goto("/");
	const section = page.locator("#experience");
	for (const width of [390, 1280]) {
		await page.setViewportSize({ width, height: 800 });
		const heights = new Set();
		for (const name of jobs) {
			await section.locator("label", { hasText: name }).click();
			await expect(section.getByRole("heading", { level: 3 })).toHaveText([name]);
			const [height, empty] = await section.locator(".roles").evaluate((card) => {
				const last = [...card.querySelectorAll("li:has(:checked) dd")].at(-1);
				return [card.offsetHeight, card.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom];
			});
			expect(empty, `${name} leaves the card empty at ${width}px`).toBeLessThan(60);
			heights.add(height);
		}
		if (width > 768) expect(heights.size, "the card resizes").toBe(1);
	}
});
