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
