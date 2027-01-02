const { test, expect } = require("./portfolio");

test("Greyfall demo opens and plays, then pauses when the slide changes", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("link", { name: "watch the demo" }).click();
	const gallery = page.getByRole("region", { name: "Greyfall demo and screenshots" });
	const video = gallery.locator("video");
	const full = page.getByRole("link", { name: "open full size" });
	await expect(gallery.getByRole("status")).toHaveText("Gameplay demo");
	await expect(gallery.locator(".building__thumbs img")).toHaveCount(8);
	await expect(video).toHaveJSProperty("muted", false);
	await expect(video).toHaveJSProperty("paused", false);
	await expect(video).toHaveJSProperty("controls", true);
	await expect(video).toBeFocused();
	await gallery.getByRole("button", { name: "Next screenshot" }).click();
	await expect(gallery.getByRole("status")).toHaveText("Journey begins");
	await expect(video).toHaveJSProperty("paused", true);
	await gallery.getByRole("button", { name: "Previous screenshot" }).click();
	await expect(full).toHaveAttribute("href", /greyfall-gameplay\.mp4$/);
	await page.keyboard.press("Escape");
	await expect(full).toBeHidden();
	await expect(page.getByRole("link", { name: "watch the demo" })).toBeFocused();
});
