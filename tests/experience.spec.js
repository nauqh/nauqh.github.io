const { test, expect } = require("./portfolio");

test("role tabs fit without swiping and both CoderSchool pages are reachable", async ({ page }) => {
	await page.goto("/");
	const section = page.locator("#experience");
	const list = section.getByRole("tablist");
	const tabs = list.getByRole("tab");
	const panel = section.getByRole("tabpanel");
	await expect(tabs).toHaveCount(4);

	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		expect(await list.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
		for (const tab of await tabs.all()) {
			await tab.click();
			await expect(panel).toHaveAttribute("id", await tab.getAttribute("aria-controls"));
			expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
		}
		await tabs.first().press("ArrowDown");
		await expect(tabs.nth(1)).toBeFocused();
		await expect(list).toHaveAttribute("aria-orientation", "vertical");
		expect(await tabs.evaluateAll(items => items.every((item, i) =>
			item.offsetHeight >= 44 && (!i || item.offsetTop > items[i - 1].offsetTop)
		))).toBe(true);
	}

	await tabs.first().click();
	await expect(panel.locator(".job-face:not([inert]) .job-metrics")).toContainText("learning platform");
	await expect(panel.locator(".job-face:not([inert]) .job-description")).toContainText("grading");
	await panel.getByRole("button", { name: /BI platform/ }).click();
	await expect(panel.getByRole("button", { name: /learning platform/ })).toBeFocused();
	await expect(panel.locator(".job-face:not([inert]) .job-metrics")).toContainText("business intelligence");
	await expect(panel.locator(".job-face:not([inert]) .job-description")).toContainText("Metabase");
	await page.keyboard.press("Enter");
	await expect(panel.getByRole("button", { name: /BI platform/ })).toBeFocused();
});
