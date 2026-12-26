const { test, expect } = require("./portfolio");

test("Greyfall demo plays, then pauses when the slide changes", async ({ page }) => {
	await page.goto("/");
	const gallery = page.getByRole("region", { name: "Greyfall demo and screenshots" });
	const video = gallery.locator("video");
	await expect(gallery.getByRole("status")).toHaveText("Gameplay demo");
	await expect(gallery.locator(".building__thumbs img")).toHaveCount(8);
	await expect(video).toHaveJSProperty("muted", false);
	await video.press("Space");
	await expect(video).toHaveJSProperty("paused", false);
	await gallery.getByRole("button", { name: "Next screenshot" }).click();
	await expect(gallery.getByRole("status")).toHaveText("Journey begins");
	await expect(video).toHaveJSProperty("paused", true);
	await gallery.getByRole("button", { name: "Previous screenshot" }).click();
	await gallery.getByRole("button", { name: /Enlarge/ }).click();
	await expect(page.getByRole("link", { name: "open full size" })).toHaveAttribute("href", /greyfall-gameplay\.mp4$/);
});

for (const target of [".building__play", "video"]) {
	test(`Greyfall demo starts from ${target} and shows the player bar only then`, async ({ page }) => {
		await page.goto("/");
		const gallery = page.getByRole("region", { name: "Greyfall demo and screenshots" });
		const video = gallery.locator("video");
		await expect(video).toHaveJSProperty("controls", false);
		await expect(gallery.getByRole("button", { name: "watch the demo" })).toBeVisible();
		await gallery.locator(target).click();
		await expect(video).toHaveJSProperty("paused", false);
		await expect(video).toHaveJSProperty("controls", true);
		await expect(video).toBeFocused();
		await expect(gallery.locator(".building__play")).toBeHidden();
	});
}

test("Greyfall expand button appears on hover and keyboard focus", async ({ page }) => {
	await page.goto("/");
	const gallery = page.getByRole("region", { name: "Greyfall demo and screenshots" });
	const expand = gallery.getByRole("button", { name: /Enlarge/ });
	await expect(expand).toHaveCSS("opacity", "0");
	await gallery.locator("video").hover();
	await expect(expand).toHaveCSS("opacity", "1");
	await expand.hover();
	await expect(expand).toHaveCSS("opacity", "1");
	await page.mouse.move(0, 0);
	await expect(expand).toHaveCSS("opacity", "0");
	await gallery.getByRole("button", { name: "Next screenshot" }).focus();
	await page.keyboard.press("Tab");
	await expect(expand).toBeFocused();
	await expect(expand).toHaveCSS("opacity", "1");
});

test.describe("on touch screens", () => {
	test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
	test("Greyfall expand button stays visible", async ({ page }) => {
		await page.goto("/");
		await expect(page.locator(".building__expand")).toHaveCSS("opacity", "1");
	});
});
