const { test, expect } = require("./portfolio");

test("Greyfall demo plays, then pauses when the slide changes", async ({ page }) => {
	await page.goto("/");
	const gallery = page.getByRole("region", { name: "Greyfall demo and screenshots" });
	const video = gallery.locator("video");
	await expect(gallery.getByRole("status")).toHaveText("Gameplay demo");
	await expect(gallery.locator(".building__thumbs img")).toHaveCount(8);
	await expect(video).toHaveJSProperty("muted", false);
	await gallery.getByRole("button", { name: "watch the demo" }).click();
	await expect(video).toHaveJSProperty("paused", false);
	await expect(video).toHaveJSProperty("controls", true);
	await expect(video).toBeFocused();
	await gallery.getByRole("button", { name: "Next screenshot" }).click();
	await expect(gallery.getByRole("status")).toHaveText("Journey begins");
	await expect(video).toHaveJSProperty("paused", true);
	await gallery.getByRole("button", { name: "Previous screenshot" }).click();
	await gallery.getByRole("button", { name: /Enlarge/ }).click();
	await expect(page.getByRole("link", { name: "open full size" })).toHaveAttribute("href", /greyfall-gameplay\.mp4$/);
});
