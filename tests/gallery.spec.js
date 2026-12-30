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

test("the opening picture fills the window, then leaves the demo and the words free", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const cover = page.locator(".building__cover");
	const play = page.getByRole("link", { name: "Play Greyfall" });
	const scroll = (screens) => page.locator("#building").evaluate((section, screens) => {
		lenis.scrollTo(section.getBoundingClientRect().top + scrollY + screens * innerHeight, { immediate: true });
	}, screens);
	await scroll(0);
	await expect(cover).toHaveCSS("clip-path", "inset(0px)");
	await expect(page.locator(".building__pitch")).toHaveCSS("opacity", "0");
	// A click on the picture must not press the link that waits under it.
	expect(await play.evaluate(link => {
		const { left, top } = link.getBoundingClientRect();
		return document.elementFromPoint(left + 5, top + 5).closest(".building__cover") !== null;
	})).toBe(true);
	// The keyboard reaches the link under the picture, and the page moves on to where it can be seen.
	await play.focus();
	await expect(page.locator(".building__pitch")).toHaveCSS("opacity", "1");
	await expect(play).toBeInViewport({ ratio: 1 });
	const uncovered = /^inset\(([\d.]+px) .+ calc\(100% - \1\)/;
	await expect(cover).toHaveCSS("clip-path", uncovered);
	await page.waitForFunction(() => !lenis.isScrolling);
	await scroll(0.9);
	await expect(cover).not.toHaveCSS("clip-path", uncovered);
	await page.locator("#greyfall-shots video").focus();
	await expect(cover).toHaveCSS("clip-path", uncovered);
	await expect(play).toHaveCSS("pointer-events", "auto");
	await page.waitForFunction(() => !lenis.isScrolling);
	await scroll(1.82);
	await expect(page.locator(".building__actions")).toHaveCSS("opacity", "0");
	await expect(play).toHaveCSS("pointer-events", "none");
});
