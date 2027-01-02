const { test, expect } = require("./portfolio");

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date("2026-12-17T03:30:00Z"))); // 2:30 pm in Melbourne

test("the hero computer switches between the day and the local time", async ({ page }) => {
	await page.goto("/");
	const computer = page.locator(".desk__computer");
	await expect(computer.locator(".desk__day")).toBeVisible();
	await expect(computer.locator(".desk__clock")).toBeHidden();
	await computer.click();
	await expect(computer.locator(".desk__clock")).toBeVisible();
	await expect(computer.locator(".desk__day")).toBeHidden();
	await expect(page.locator("#melbourne-time")).not.toBeEmpty();
	const [navTime, screenTime] = await page.locator("#melbourne-time, .desk__computer .desk__time").allTextContents();
	expect(screenTime).toBe(navTime);
	await computer.press("Enter");
	await expect(computer.locator(".desk__day")).toBeVisible();
	await computer.press("Space");
	await expect(computer.locator(".desk__clock")).toBeVisible();
	await expect(page.locator(".desk__keys a", { hasText: "Resume" })).toHaveAttribute("href", "assets/pdf/resume.pdf");
});
