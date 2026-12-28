const { test, expect } = require("./portfolio");

for (const width of [390, 1440]) {
	test(`menu restores focus when dismissed at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/");
		const trigger = page.getByRole("button", { name: "Open menu", includeHidden: true });
		const menu = page.getByRole("dialog", { name: "Menu" });
		await trigger.click();
		await expect(menu).toHaveJSProperty("inert", false);
		await menu.getByRole("button", { name: "Close menu" }).click({ trial: true });
		await expect(menu.locator(":focus")).toHaveCount(1);
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await page.keyboard.press("Escape");
		// A clipped overlay still has a bounding box, even when closed.
		await expect(menu).toHaveJSProperty("inert", true);
		await expect(menu).toHaveCSS("pointer-events", "none");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(trigger).toBeFocused();
		await trigger.click({ trial: true });
	});
}

for (const path of ["/", "/archive.html", "/404.html"]) {
	test(`the header and the menu use the whole page width on ${path}`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(path);
		const rect = (selector) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().toJSON());
		for (const [width, height] of [[2048, 1010], [1280, 680], [992, 700], [834, 1112], [667, 375], [390, 664], [320, 568]]) {
			await page.setViewportSize({ width, height });
			const [logo, open] = await Promise.all(["#header .nav__logo", "#navMenuBtn"].map(rect));
			const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
			// The lines end 0.25rem inside the button.
			expect(logo.left, `same margin on both sides at ${width}`).toBeCloseTo(width - open.right + 0.25 * rem, 0);
			expect(logo.left).toBeLessThan(width * 0.07);
			// On phones a Greyfall card reaches both edges.
			if (path === "/" && width >= 768) expect(logo.left).toBeCloseTo((await rect("#building")).left, 0);
			await page.locator("#navMenuBtn").click();
			const [sheet, close] = await Promise.all(["#navOverlay", "#navClose"].map(rect));
			expect([sheet.left, sheet.top, sheet.width]).toEqual([0, 0, width]);
			expect(sheet.bottom).toBeLessThanOrEqual(height);
			expect(close.right, "the cross lies on the two lines").toBeCloseTo(open.right, 0);
			expect(close.top).toBeCloseTo(open.top, 0);
			const links = await page.locator(".nav-overlay__link").evaluateAll((els) => els.map((el) => ({ top: el.getBoundingClientRect().top, fits: el.scrollWidth <= el.clientWidth })));
			expect(links).toHaveLength(5);
			expect(links.every((link) => link.fits), `no word is cut at ${width}`).toBe(true);
			expect(new Set(links.map((link) => link.top)).size).toBe(width >= 992 ? 1 : 5);
			// Each word has the object of its section beside it, except in a window too low for them.
			const objects = await page.locator(".nav-overlay__link").evaluateAll((els) => Promise.all(els.map(async (el) => {
				const art = el.querySelector("img");
				await art.decode();
				const [box, word] = [art, el.querySelector("b")].map((part) => part.getBoundingClientRect());
				return { shown: box.height > 40, clear: !box.height || box.bottom <= word.top || box.left >= word.right, inPage: !box.height || (box.left >= 0 && box.right <= innerWidth) };
			})));
			expect(objects, `at ${width}`).toEqual(Array(5).fill({ shown: height >= 480, clear: true, inPage: true }));
			await page.locator(".nav-overlay__link").last().click({ trial: true });
			await page.keyboard.press("Escape");
		}
	});
}

test("pointing at a menu word underlines it and the others step back", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	await page.locator("#navMenuBtn").click();
	const links = page.locator(".nav-overlay__link");
	// The words come in one after another.
	await expect(links.last().locator("b")).toHaveCSS("translate", "0px");
	await expect(links.last().locator("span")).toHaveCSS("opacity", "1");
	const stroke = (link) => link.locator("b").evaluate((word) => getComputedStyle(word, "::after").clipPath);
	expect(await stroke(links.nth(3))).toBe("inset(0px 100% 0px 0px)");
	await links.nth(3).hover();
	await expect.poll(() => stroke(links.nth(3))).toBe("inset(0px)");
	await expect(links.nth(3)).toHaveCSS("color", "rgb(0, 0, 0)");
	await expect(links.nth(3).locator("img")).toHaveCSS("opacity", "1");
	await expect(links.nth(1)).toHaveCSS("color", "rgb(170, 170, 170)");
	await expect(links.nth(1).locator("img")).toHaveCSS("opacity", "0.35");
	await links.nth(3).click();
	await expect(page.locator("#navOverlay")).toHaveJSProperty("inert", true);
	await expect(page.locator("#work")).toBeInViewport();
});

test("keyboard focus brings back a header that scrolled away", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/");
	const header = page.locator("#header");
	await page.mouse.wheel(0, 700);
	await page.mouse.wheel(0, 700);
	await expect(header).not.toBeInViewport();
	await page.keyboard.press("Tab");
	await expect(header.locator(":focus-visible")).toBeInViewport();
});

test("a glide that settles between two pixels leaves the nav as it was", async ({ page }) => {
	await page.goto("/");
	// Lenis only glides with motion on.
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const header = page.locator("#header");
	const glide = (to) => page.evaluate((to) => new Promise((onComplete) => lenis.scrollTo(to, { duration: 0.3, onComplete })), to);
	await glide(1200.4);
	await expect(header).toHaveClass(/header--hidden/);
	await glide(999.6);
	await expect(header).not.toHaveClass(/header--hidden/);
});
