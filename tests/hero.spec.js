const { test, expect } = require("./portfolio");

test("the hero computer cycles through greeting, local time and face", async ({ page }) => {
	await page.goto("/");
	const computer = page.locator(".desk__computer");
	await expect(computer.locator(".desk__face")).toBeVisible();
	await computer.click();
	await expect(computer.locator(".desk__hello")).toBeVisible();
	await computer.press("Enter");
	await expect(computer.locator(".desk__clock")).toBeVisible();
	await expect(page.locator("#melbourne-time")).not.toBeEmpty();
	const [navTime, screenTime] = await page.locator("#melbourne-time, .desk__computer .desk__time").allTextContents();
	expect(screenTime).toBe(navTime);
	await computer.press("Space");
	await expect(computer.locator(".desk__face")).toBeVisible();
	await expect(page.locator(".desk__keys a", { hasText: "Resume" })).toHaveAttribute("href", "assets/pdf/resume.pdf");
});
