const { test, expect } = require("./portfolio");

const names = ["sleeping", "coffee-ing", "working", "off the clock"];
const scrollTo = (page, y) => page.evaluate(y => lenis.scrollTo(y, { immediate: true }), y);
const allInView = async deck => {
	for (const card of await deck.locator(".day__card").all()) await expect(card).toBeInViewport({ ratio: 0.99 });
};

test("the deck follows Melbourne time across midnight", async ({ page }) => {
	await page.clock.install({ time: new Date("2026-12-17T20:30:00Z") }); // 7:30 am in Melbourne
	await page.goto("/");
	const row = page.locator("#day");
	for (const [hours, status] of [[0, "coffee-ing"], [2, "working"], [9, "off the clock"], [5, "sleeping"], [3, "sleeping"]]) {
		if (hours) await page.clock.fastForward(hours * 3600000);
		await expect(row).toHaveAccessibleName(`Quan is ${status}`);
		await expect(page.locator("#deck .is-now b")).toHaveText(status);
		await expect(page.locator(".desk__day text").first()).toHaveText(status, { ignoreCase: true });
	}
});

test("the daily schedule fits on a phone and closes on Escape or scroll", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await page.goto("/");
	const deck = page.locator("#deck");
	await scrollTo(page, 1200);
	await deck.press("Enter");
	await expect(deck).toHaveAttribute("aria-expanded", "true");
	await expect(deck.locator("b")).toHaveText(names);
	await allInView(deck);
	await page.keyboard.press("Escape");
	await expect(deck).toHaveAttribute("aria-expanded", "false");
	await deck.press("Enter");
	await expect(deck).toHaveAttribute("aria-expanded", "true");
	await page.mouse.wheel(0, -200);
	await expect(deck).toHaveAttribute("aria-expanded", "false");
});
