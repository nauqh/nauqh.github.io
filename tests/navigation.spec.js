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

test("a link to a section keeps the header while the page above still grows", async ({ page }) => {
	await page.goto("/#agents");
	await page.waitForFunction("lastScroll < Infinity && lenis.isScrolling === false");
	const header = page.locator("#header");
	const before = await page.evaluate(() => scrollY);
	// Late fonts do the same: the browser keeps the section in place, which moves the scroll position.
	await page.evaluate(() => { document.querySelector("#about").style.paddingTop = "40rem"; });
	await expect.poll(() => page.evaluate("lastScroll")).toBeGreaterThan(before + 100);
	await expect(header).not.toHaveClass(/header--hidden/);
	await page.mouse.wheel(0, 400);
	await expect(header).toHaveClass(/header--hidden/);
});

for (const reducedMotion of ["no-preference", "reduce"]) {
	test(`the full bar leaves whole, comes back small and grows again at the top (motion: ${reducedMotion})`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion });
		await page.goto("/");
		const header = page.locator("#header");
		const name = header.locator(".nav__identity");
		const height = async () => (await header.boundingBox()).height;
		const to = (y) => page.evaluate((y) => lenis.scrollTo(y, { immediate: true }), y);
		const logo = async () => (await header.locator(".nav__logo-svg").boundingBox()).width;
		const full = await height();
		const fullLogo = await logo();
		if (reducedMotion === "reduce") await expect(header).toHaveCSS("transition-duration", "0s");
		await header.evaluate((bar) => {
			new MutationObserver(() => {
				if (bar.classList.contains("header--slim")) window.changedAt ??= bar.getBoundingClientRect().bottom;
			}).observe(bar, { attributeFilter: ["class"] });
		});
		await to(30);
		await to(1200);
		await expect(header).toHaveClass(/header--slim/);
		expect(await page.evaluate(() => window.changedAt)).toBeLessThanOrEqual(0);
		await to(900);
		await expect(header).toBeInViewport({ ratio: 0.99 });
		await expect(name).toBeHidden();
		expect(await height()).toBeLessThan(full);
		expect(await logo()).toBeGreaterThanOrEqual(fullLogo - 0.01);
		for (const control of await header.locator(".nav__logo, #navMenuBtn").all()) {
			// 44px, less the rounding while the bar slides in.
			expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(43.99);
		}
		await to(0);
		await expect(name).toBeVisible();
		await expect.poll(height).toBe(full);
	});
}
