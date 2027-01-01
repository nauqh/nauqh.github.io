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

test("arrow keys go through the jobs, and Tab finds only the links of the chosen one", async ({ page }) => {
	await page.goto("/");
	const section = page.locator("#experience");
	const list = section.getByRole("radio");
	await list.first().focus();
	await page.keyboard.press("Tab");
	await expect(section.getByRole("link", { name: "sit the demo exam" })).toBeFocused();
	await list.first().focus();
	for (const i of [1, 2, 3]) {
		await page.keyboard.press("ArrowDown");
		await expect(list.nth(i)).toBeFocused();
		await expect(section.getByRole("heading", { level: 3 })).toHaveText([jobs[i]]);
	}
	await page.keyboard.press("Tab");
	expect(await section.evaluate((el) => el.contains(document.activeElement))).toBe(false);
});
