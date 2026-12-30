const { test, expect } = require("./portfolio");

test("the deck follows Melbourne time across midnight", async ({ page }) => {
	await page.clock.install({ time: new Date("2026-12-17T20:30:00Z") }); // 7:30 am in Melbourne
	await page.goto("/");
	const deck = page.locator("#deck");
	for (const [hours, status] of [[0, "coffee-ing"], [2, "working"], [9, "off the clock"], [5, "sleeping"], [3, "sleeping"]]) {
		if (hours) await page.clock.fastForward(hours * 3600000);
		await expect(deck).toHaveAccessibleName(`Quan is ${status}`);
		await expect(deck.locator(".is-now b")).toHaveText(status);
	}
});

test("the daily schedule fits on a phone and closes on Escape or scroll", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await page.goto("/");
	const deck = page.locator("#deck");
	await deck.press("Enter");
	await expect(deck).toHaveAttribute("aria-expanded", "true");
	await expect(deck.locator("b")).toHaveText(["sleeping", "coffee-ing", "working", "off the clock"]);
	for (const card of await deck.locator(".deck__card").all()) await expect(card).toBeInViewport({ ratio: 0.99 });
	await page.keyboard.press("Escape");
	await expect(deck).toHaveAttribute("aria-expanded", "false");
	await deck.press("Enter");
	await expect(deck).toHaveAttribute("aria-expanded", "true");
	await page.mouse.wheel(0, 200);
	await expect(deck).toHaveAttribute("aria-expanded", "false");
});

test("the scroll carries the deck from the computer to the corner and back", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const deck = page.locator("#deck");
	const middle = () => deck.evaluate(el => {
		const { top, bottom } = el.getBoundingClientRect();
		return (top + bottom) / 2 / innerHeight;
	});
	const scrollTo = y => page.evaluate(y => lenis.scrollTo(y * innerHeight, { immediate: true }), y);

	await expect.poll(middle).toBeLessThan(0.5);
	await expect(deck).toBeInViewport({ ratio: 0.99 });
	// A hover that moves the deck off the pointer cancels its own transition, over and over.
	await deck.hover();
	await deck.evaluate(el => Promise.all(el.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished)));
	expect(await deck.evaluate(el => el.matches(":hover"))).toBe(true);
	await deck.click();
	for (const card of await deck.locator(".deck__card").all()) await expect(card).toBeInViewport({ ratio: 0.99 });
	await scrollTo(0.55);
	await expect(deck).toHaveAttribute("aria-expanded", "false");
	await expect.poll(middle).toBeGreaterThan(0.8);
	await expect(deck).toBeInViewport();
	await scrollTo(1.5);
	await expect(deck).not.toBeInViewport();
	await scrollTo(0);
	await expect.poll(middle).toBeLessThan(0.5);
});
