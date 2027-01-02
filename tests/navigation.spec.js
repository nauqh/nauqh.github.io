const { test, expect } = require("./portfolio");

for (const path of ["/", "/404.html"]) {
	test(`menu takes focus and Escape returns it on ${path}`, async ({ page }) => {
		await page.goto(path);
		const trigger = page.locator("#navMenuBtn");
		const menu = page.locator("#navOverlay");
		await trigger.click();
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await expect(menu.locator(":focus")).toHaveCount(1);
		await expect(menu.getByRole("link", { name: /Projects/ })).toHaveAttribute("href", /#work$/);
		await page.keyboard.press("Escape");
		await expect(menu).toHaveJSProperty("inert", true);
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(trigger).toBeFocused();
	});
}

test("the 404 page sends visitors back to the portfolio", async ({ page }) => {
	await page.goto("/404.html");
	const action = page.getByRole("main").getByRole("link");
	await expect(action).toHaveCount(1);
	await action.click();
	await expect(page.locator("#home")).toBeInViewport();
});

test("keyboard focus brings back a header that scrolled away", async ({ page }) => {
	await page.goto("/");
	const header = page.locator("#header");
	await page.mouse.wheel(0, 700);
	await page.mouse.wheel(0, 700);
	await expect(header).not.toBeInViewport();
	await page.keyboard.press("Tab");
	await expect(header.locator(":focus-visible")).toBeInViewport();
});
