const { test, expect } = require("./portfolio");

test("categories switch the tool list without expanding the rows", async ({ page }) => {
	await page.goto("/");
	const stack = page.locator(".stack");
	const tabs = stack.getByRole("tab");
	const pane = stack.getByRole("tabpanel");
	await expect(pane).toContainText("LangChain");
	await tabs.nth(1).hover();
	await expect(pane).toContainText("Python");
	const hovered = await tabs.nth(1).boundingBox();
	await page.mouse.down();
	expect(await tabs.nth(1).boundingBox()).toEqual(hovered);
	await page.mouse.up();
	await tabs.nth(1).press("ArrowDown");
	await expect(pane).toContainText("Docker");
	await page.keyboard.press("Tab");
	await expect(pane.getByRole("button", { name: "FastAPI" })).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(pane).toContainText("FastAPI projects");
	await page.keyboard.press("Escape");
	await expect(pane).toContainText("Docker");
	for (const width of [320, 834, 992, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		const rows = stack.getByRole("tablist");
		const box = await rows.boundingBox();
		for (const [i, tool] of ["LangChain", "Python", "Docker", "React"].entries()) {
			await tabs.nth(i).click();
			await expect(pane).toContainText(tool);
			await expect(pane.locator("img")).toHaveJSProperty("complete", true);
			expect(await pane.locator("img").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
			expect((await rows.boundingBox()).height).toBe(box.height);
			expect(await stack.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
		}
		const tools = await pane.boundingBox();
		if (width >= 768) expect(tools.x).toBeGreaterThanOrEqual(box.x + box.width);
		else expect(tools.y).toBeGreaterThanOrEqual((await rows.boundingBox()).y + box.height);
	}
	await expect(page.getByRole("button", { name: "Shuffle" })).toHaveCount(0);
	await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
});
