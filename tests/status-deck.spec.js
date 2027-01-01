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
	await scrollTo(page, 1000);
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

test("the deck comes only when you scroll up, and never over the hero or the footer", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const deck = page.locator("#deck");
	const row = page.locator("#day");

	await expect(row).toBeInViewport({ ratio: 0.99 });
	await expect(deck).toBeHidden();
	await scrollTo(page, 200);
	await expect(deck).toBeHidden();
	await scrollTo(page, 1500);
	await expect(deck).toBeHidden();
	await scrollTo(page, 1400);
	await expect(deck).toBeVisible();
	await expect(deck).toBeInViewport({ ratio: 0.99 });
	// Closed, only the drawing shows. The mouse brings the current card in whole.
	const current = deck.locator(".is-now");
	await expect(current.locator("svg")).toBeInViewport({ ratio: 0.99 });
	await expect(current.locator("b")).toHaveCSS("opacity", "0");
	// A hover that moves the deck off the pointer cancels its own transition, over and over.
	await deck.hover();
	await deck.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)));
	expect(await deck.evaluate(el => el.matches(":hover"))).toBe(true);
	await expect(current).toBeInViewport({ ratio: 0.99 });
	await expect(current.locator("b")).toHaveCSS("opacity", "1");
	await deck.click();
	await allInView(deck);
	await scrollTo(page, 1600);
	await expect(deck).toHaveAttribute("aria-expanded", "false");
	await expect(deck).toBeHidden();
	await page.evaluate(() => lenis.scrollTo(lenis.limit, { immediate: true }));
	await page.evaluate(() => lenis.scrollTo(lenis.limit - 40, { immediate: true }));
	await expect(deck).toBeHidden();
	await scrollTo(page, 0);
	await expect(deck).toBeHidden();
	await expect(row).toBeInViewport({ ratio: 0.99 });
});

test("the day lies in a row under the intro, clear of the computer and the title", async ({ page }) => {
	await page.goto("/");
	const layout = () => page.evaluate(() => {
		const box = selector => document.querySelector(selector).getBoundingClientRect();
		const cards = [...document.querySelectorAll("#day .day__card")].map(card => card.getBoundingClientRect());
		const [intro, name, computer, last] = [box(".home__intro"), box(".home__name"), box(".desk__computer"), cards.at(-1)];
		return {
			leftEdge: Math.abs(cards[0].left - intro.left) < 1,
			row: cards.every((card, i) => !i || (card.left > cards[i - 1].right && Math.abs(card.top - cards[0].top) < 1)),
			underIntro: last.top > intro.bottom,
			aboveName: last.bottom < name.top,
			clearOfComputer: last.right < computer.left || last.bottom < computer.top,
		};
	});
	for (const [width, height] of [[1280, 680], [834, 1112], [390, 844]]) {
		await page.setViewportSize({ width, height });
		await expect.poll(layout, { message: `${width}px` }).toEqual({ leftEdge: true, row: true, underIntro: true, aboveName: true, clearOfComputer: true });
	}
});
